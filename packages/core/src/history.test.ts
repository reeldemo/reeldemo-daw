import { describe, expect, it } from 'vitest';

import { createEmptyProject, setTempo } from './project.js';
import {
  createHistory,
  historyPush,
  historyRedo,
  historyUndo,
} from './history.js';

describe('undo/redo', () => {
  it('restores previous snapshots', () => {
    const p = createEmptyProject();
    const state = createHistory(p);
    const p2 = structuredClone(state.present);
    setTempo(p2, 128);
    historyPush(state, p2);
    expect(state.present.tempo).toBe(128);
    historyUndo(state);
    expect(state.present.tempo).toBe(120);
    historyRedo(state);
    expect(state.present.tempo).toBe(128);
  });
});