import { createEmptyProject, historyUndo, isMidiClip } from '@reeldemo/core';
import { normalizeSymbolicSketchPayload, sketchResultSchema } from '@reeldemo/ai-provider';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import type { Command } from './commands.js';
import {
  acceptAiDiff,
  applyDiffItemsToProject,
  buildAiDiffAudibleProject,
  childIndicesForAddedTrack,
  computeAiDiff,
  formatDiffItemLabel,
  isDiffItemGroupedUnderNewTrack,
  rejectAiDiff,
} from './ai-diff.js';
import {
  acceptPendingAiDiff,
  applyPendingAiDiffItems,
  createCommandBus,
  dispatchBatch,
  getProject,
} from './bus.js';
import { executeBatch } from './execute.js';
import { stubAiCommandBatch } from './stub-ai-generator.js';
import { sketchToCommandBatch } from './sketch-to-commands.js';

const AI = { kind: 'ai' as const, id: 'ai', displayName: 'AI' };

function loadCompactWarmBassSketch() {
  const path = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../ai-provider/test/fixtures/compact-warm-bass-soft-beat.json',
  );
  return sketchResultSchema.parse(normalizeSymbolicSketchPayload(JSON.parse(readFileSync(path, 'utf8'))));
}

describe('AI Diff', () => {
  it('accept applies staged project', () => {
    const base = createEmptyProject();
    const staged = structuredClone(base);
    const commands = stubAiCommandBatch('test groove', AI);
    executeBatch(staged, commands);
    const diff = computeAiDiff(base, staged);
    expect(diff.items.length).toBeGreaterThan(0);
    const next = acceptAiDiff(diff);
    expect(next.tracks.length).toBeGreaterThan(0);
  });

  it('reject keeps base project', () => {
    const base = createEmptyProject();
    const staged = structuredClone(base);
    executeBatch(staged, stubAiCommandBatch('x', AI));
    const diff = computeAiDiff(base, staged);
    const kept = rejectAiDiff(diff);
    expect(kept.tracks).toHaveLength(0);
  });

  it('bus stages AI batches by default', () => {
    const state = createCommandBus(createEmptyProject(), { aiApplyMode: 'ai-diff' });
    const cmds: Command[] = stubAiCommandBatch('house', AI);
    const res = dispatchBatch(state, cmds);
    expect(res.pendingAiDiff).not.toBeNull();
    expect(getProject(state).tracks).toHaveLength(0);
  });

  it('applies a single diff item over the bus with undo', () => {
    const state = createCommandBus(createEmptyProject(), { aiApplyMode: 'ai-diff' });
    const cmds: Command[] = stubAiCommandBatch('house', AI);
    dispatchBatch(state, cmds);
    const diff = state.pendingAiDiff;
    expect(diff).not.toBeNull();
    if (!diff) return;

    const trackIndex = diff.items.findIndex((i) => i.entity === 'track' && i.kind === 'added');
    expect(trackIndex).toBeGreaterThanOrEqual(0);
    const grouped = childIndicesForAddedTrack(diff, trackIndex);
    applyPendingAiDiffItems(state, [trackIndex]);
    expect(getProject(state).tracks.length).toBeGreaterThan(0);
    expect(state.pendingAiDiff?.items.length).toBe(diff.items.length - grouped.length);

    const undone = historyUndo(state.history);
    expect(undone).not.toBeNull();
    expect(undone!.tracks.length).toBe(0);
  });

  it('acceptPendingAiDiff assigns new clips to session slots', () => {
    const state = createCommandBus(createEmptyProject(), { aiApplyMode: 'ai-diff' });
    dispatchBatch(state, stubAiCommandBatch('house', AI));
    acceptPendingAiDiff(state);
    const project = getProject(state);
    const filled = project.session!.rows.flatMap((r) => r.slots).filter((s) => s.clipId);
    expect(filled.length).toBeGreaterThanOrEqual(2);
  });

  it('buildAiDiffAudibleProject can exclude arrangement', () => {
    const base = createEmptyProject();
    const staged = structuredClone(base);
    executeBatch(staged, stubAiCommandBatch('x', AI));
    const diff = computeAiDiff(base, staged);
    const pendingOnly = buildAiDiffAudibleProject(diff, false);
    expect(Object.keys(pendingOnly.clips).length).toBeGreaterThan(0);
    expect(base.tracks.length).toBe(0);
  });

  it('applyDiffItemsToProject merges track add', () => {
    const base = createEmptyProject();
    const staged = structuredClone(base);
    executeBatch(staged, stubAiCommandBatch('x', AI));
    const diff = computeAiDiff(base, staged);
    const trackAddIndex = diff.items.findIndex((i) => i.entity === 'track' && i.kind === 'added');
    expect(trackAddIndex).toBeGreaterThanOrEqual(0);
    const next = applyDiffItemsToProject(base, diff, [trackAddIndex]);
    expect(next.tracks.length).toBe(1);
  });

  it('applying a grouped new-track row applies clips and leaves no child diff items', () => {
    const sketch = loadCompactWarmBassSketch();
    const base = createEmptyProject();
    const staged = structuredClone(base);
    executeBatch(staged, sketchToCommandBatch(sketch, AI));
    const diff = computeAiDiff(base, staged);

    const warmBassIndex = diff.items.findIndex(
      (i) => i.entity === 'track' && i.kind === 'added' && i.after?.name === 'Warm Bass',
    );
    expect(warmBassIndex).toBeGreaterThanOrEqual(0);
    const group = childIndicesForAddedTrack(diff, warmBassIndex);
    expect(group.length).toBeGreaterThan(1);

    const state = createCommandBus(createEmptyProject(), { aiApplyMode: 'ai-diff' });
    state.pendingAiDiff = diff;
    applyPendingAiDiffItems(state, [warmBassIndex]);

    const trackItem = diff.items[warmBassIndex]!;
    expect(trackItem.entity).toBe('track');
    const trackId = trackItem.entity === 'track' ? trackItem.trackId : '';
    const remainingForTrack = state.pendingAiDiff?.items.filter(
      (item) =>
        (item.entity === 'track' && item.trackId === trackId) ||
        (item.entity === 'clip' && item.after?.trackId === trackId) ||
        (item.entity === 'note' &&
          diff.stagedProject.clips[item.clipId]?.trackId === trackId),
    );
    expect(remainingForTrack?.length ?? 0).toBe(0);

    const project = getProject(state);
    const track = project.tracks.find((t) => t.name === 'Warm Bass');
    expect(track).toBeDefined();
    const clip = Object.values(project.clips).find((c) => c.trackId === track!.id);
    expect(clip).toBeDefined();
    expect(isMidiClip(clip!)).toBe(true);
    if (isMidiClip(clip!)) {
      expect(clip.notes.length).toBe(8);
    }
  });

  it('formatDiffItemLabel avoids internal ids', () => {
    const sketch = loadCompactWarmBassSketch();
    const base = createEmptyProject();
    const staged = structuredClone(base);
    executeBatch(staged, sketchToCommandBatch(sketch, AI));
    const diff = computeAiDiff(base, staged);
    const labels = diff.items
      .filter((item) => !isDiffItemGroupedUnderNewTrack(item, diff.items, diff.stagedProject))
      .map((item) => formatDiffItemLabel(item, diff.stagedProject))
      .join('\n');
    expect(labels).not.toMatch(/\b(trk|clp)_/);
    expect(labels).toMatch(/Warm Bass/);
  });
});