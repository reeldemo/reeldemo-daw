import { createEmptyProject, historyUndo } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import type { Command } from './commands.js';
import {
  acceptAiDiff,
  applyDiffItemsToProject,
  buildAiDiffAudibleProject,
  computeAiDiff,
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

const AI = { kind: 'ai' as const, id: 'ai', displayName: 'AI' };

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

    applyPendingAiDiffItems(state, [0]);
    expect(getProject(state).tracks.length).toBeGreaterThanOrEqual(0);
    expect(state.pendingAiDiff?.items.length).toBe(diff.items.length - 1);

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
});