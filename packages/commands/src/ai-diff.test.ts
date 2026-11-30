import { createEmptyProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import type { Command } from './commands.js';
import { acceptAiDiff, computeAiDiff, rejectAiDiff } from './ai-diff.js';
import { createCommandBus, dispatchBatch, getProject } from './bus.js';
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
});