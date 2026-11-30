import { createEmptyProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { mergeInteropIntoProject } from './map-to-project.js';
import { createImportReport } from './report.js';
import type { InteropProject } from './types.js';

describe('mergeInteropIntoProject', () => {
  it('adds MIDI tracks and reports marker loss on v2', () => {
    const base = createEmptyProject('Base');
    const interop: InteropProject = {
      tempoEvents: [{ beat: 0, bpm: 128 }],
      timeSignatureEvents: [{ beat: 0, numerator: 4, denominator: 4 }],
      markers: [{ beat: 8, name: 'Drop' }],
      tracks: [
        {
          name: 'Bass',
          kind: 'bass',
          clips: [
            {
              kind: 'midi',
              clip: {
                name: 'Bassline',
                startBeat: 0,
                lengthBeats: 4,
                notes: [{ pitch: 36, startBeat: 0, durationBeats: 1, velocity: 100 }],
              },
            },
          ],
        },
      ],
    };
    const report = createImportReport('test.reelinterop', 'test');
    const staged = mergeInteropIntoProject(base, interop, report);
    expect(staged.tempo).toBe(128);
    expect(staged.tracks).toHaveLength(1);
    expect(staged.tracks[0].type).toBe('bass');
    expect(report.dropped.some((d) => d.field === 'markers')).toBe(true);
  });
});