import { describe, expect, it } from 'vitest';

import { sketchToCommandBatch } from './sketch-to-commands.js';

const actor = { kind: 'ai' as const, id: 'test', displayName: 'AI' };

describe('sketchToCommandBatch', () => {
  it('maps sketch tracks and notes to commands', () => {
    const cmds = sketchToCommandBatch(
      {
        summary: 'Tribal groove',
        tempo: 128,
        tracks: [
          { id: 't1', name: 'Drums', color: '#000', type: 'drums', presetId: 'drums.basic' },
        ],
        clips: [
          {
            id: 'c1',
            name: 'Groove',
            kind: 'midi',
            trackId: 't1',
            startBeat: 0,
            lengthBeats: 16,
            notes: [{ pitch: 36, startBeat: 0, durationBeats: 0.25, velocity: 100 }],
          },
        ],
      },
      actor,
    );
    expect(cmds.some((c) => c.type === 'create_track')).toBe(true);
    expect(cmds.some((c) => c.type === 'write_notes')).toBe(true);
  });
});