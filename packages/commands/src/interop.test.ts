import { createEmptyProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { createCommandBus, dispatch, getProject } from './bus.js';
import type { Command } from './commands.js';

const USER: Command['actor'] = {
  kind: 'user',
  id: 'user',
  displayName: 'You',
};

const FIXTURE_JSON = JSON.stringify({
  tempoEvents: [{ positionBeat: 0, bpm: 100 }],
  timeSignatureEvents: [{ positionBar: 0, numerator: 4, denominator: 4 }],
  markers: [],
  tracks: [
    {
      name: 'Synth',
      kind: 'synth',
      clips: [
        {
          kind: 'midi',
          clip: {
            name: 'Lead',
            startBeat: 0,
            lengthBeats: 4,
            notes: [{ pitch: 60, startBeat: 0, durationBeats: 1, velocity: 90 }],
          },
        },
      ],
    },
  ],
});

describe('import_file command', () => {
  it('stages AI Diff preview without mutating history', () => {
    const state = createCommandBus(createEmptyProject());
    const data = new TextEncoder().encode(FIXTURE_JSON);
    const result = dispatch(state, {
      type: 'import_file',
      actor: USER,
      payload: { fileName: 'sketch.reelinterop', data },
    });
    expect(result.pendingAiDiff).not.toBeNull();
    expect(result.pendingAiDiff?.importReport?.fileName).toBe('sketch.reelinterop');
    expect(getProject(state).tracks).toHaveLength(0);
    expect(result.project.tracks).toHaveLength(0);
    expect(result.pendingAiDiff?.stagedProject.tracks).toHaveLength(1);
  });

});