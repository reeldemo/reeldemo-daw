import { createEmptyProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { mergeInteropIntoProject } from './map-to-project.js';
import { projectToInterop } from './map-from-project.js';
import { createImportReport } from './report.js';
import type { InteropProject } from './types.js';

describe('mergeInteropIntoProject', () => {
  it('maps tempo map, markers, and audio tracks on schema v3', () => {
    const base = createEmptyProject('Base');
    const interop: InteropProject = {
      tempoEvents: [
        { positionBeat: 0, bpm: 128 },
        { positionBeat: 16, bpm: 140 },
      ],
      timeSignatureEvents: [
        { positionBar: 0, numerator: 4, denominator: 4 },
        { positionBar: 8, numerator: 3, denominator: 4 },
      ],
      markers: [{ positionBeat: 8, name: 'Drop' }],
      tracks: [
        {
          name: 'Vocals',
          kind: 'audio',
          clips: [
            {
              kind: 'audio',
              clip: {
                name: 'Take 1',
                startBeat: 0,
                lengthBeats: 4,
                sourcePath: 'media/vocals.wav',
                offsetSamples: 0,
                lengthSamples: 44100,
                gain: 1,
              },
            },
          ],
        },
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
    expect(staged.tempoMap).toHaveLength(2);
    expect(staged.tempoMap[1].bpm).toBe(140);
    expect(staged.timeSignatureMap).toHaveLength(2);
    expect(staged.markers).toHaveLength(1);
    expect(staged.markers[0].name).toBe('Drop');
    expect(staged.tracks).toHaveLength(2);
    expect(staged.tracks[0].type).toBe('audio');
    expect(staged.tracks[1].type).toBe('bass');
    expect(report.dropped.some((d) => d.field === 'markers')).toBe(false);
  });

  it('round-trips maps via projectToInterop', () => {
    const interop: InteropProject = {
      tempoEvents: [{ positionBeat: 0, bpm: 100 }],
      timeSignatureEvents: [{ positionBar: 0, numerator: 6, denominator: 8 }],
      markers: [{ positionBeat: 4, name: 'Chorus' }],
      tracks: [],
    };
    const report = createImportReport('rt.reelinterop', 'test');
    const staged = mergeInteropIntoProject(createEmptyProject(), interop, report);
    const back = projectToInterop(staged);
    expect(back.tempoEvents).toEqual(interop.tempoEvents);
    expect(back.timeSignatureEvents).toEqual(interop.timeSignatureEvents);
    expect(back.markers.map((m) => ({ positionBeat: m.positionBeat, name: m.name }))).toEqual(
      interop.markers.map((m) => ({ positionBeat: m.positionBeat, name: m.name })),
    );
  });
});