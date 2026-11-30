import { describe, expect, it } from 'vitest';

import './init.js';
import { runGoldenRoundTrip } from './golden.js';
import { mergeInteropIntoProject } from './map-to-project.js';
import { projectToInterop } from './map-from-project.js';
import { createImportReport } from './report.js';
import { getInteropRegistry } from './registry.js';
import type { InteropProject } from './types.js';
import { createEmptyProject } from '@reeldemo/core';

function fixtureProject(): InteropProject {
  return {
    name: 'Golden',
    tempoEvents: [
      { positionBeat: 0, bpm: 110 },
      { positionBeat: 8, bpm: 128 },
    ],
    timeSignatureEvents: [
      { positionBar: 0, numerator: 4, denominator: 4 },
      { positionBar: 4, numerator: 3, denominator: 4 },
    ],
    markers: [{ positionBeat: 4, name: 'Build', color: '#ff8800' }],
    tracks: [
      {
        name: 'Drums',
        kind: 'drums',
        clips: [
          {
            kind: 'midi',
            clip: {
              name: 'Groove',
              startBeat: 0,
              lengthBeats: 2,
              notes: [{ pitch: 42, startBeat: 0, durationBeats: 0.5, velocity: 110 }],
            },
          },
        ],
      },
      {
        name: 'Stem',
        kind: 'audio',
        clips: [
          {
            kind: 'audio',
            clip: {
              name: 'Loop',
              startBeat: 0,
              lengthBeats: 2,
              sourcePath: 'media/loop.wav',
              offsetSamples: 0,
              lengthSamples: 22050,
              gain: 0.9,
            },
          },
        ],
      },
    ],
  };
}

describe('golden round trip harness', () => {
  it('round-trips reel-interop-json bytes', async () => {
    const registry = getInteropRegistry();
    const exported = registry.exportBytes('fixture.reelinterop', fixtureProject());
    const result = await runGoldenRoundTrip(registry, {
      name: 'reel-interop-json',
      fileName: 'fixture.reelinterop',
      input: exported.data,
      assertInteropEqual: (a, b) => {
        expect(a.name).toBe(b.name);
        expect(a.tempoEvents).toEqual(b.tempoEvents);
        expect(a.timeSignatureEvents).toEqual(b.timeSignatureEvents);
        expect(a.markers).toEqual(b.markers);
        expect(a.tracks.length).toBe(b.tracks.length);
        expect(a.tracks[1].kind).toBe('audio');
      },
    });
    expect(result.roundTripBytesLength).toBeGreaterThan(10);
  });

  it('round-trips through core project v3 mapping', () => {
    const report = createImportReport('golden.reelinterop', 'test');
    const staged = mergeInteropIntoProject(createEmptyProject(), fixtureProject(), report);
    const interop = projectToInterop(staged);
    expect(interop.tempoEvents).toEqual(fixtureProject().tempoEvents);
    expect(interop.markers).toEqual(fixtureProject().markers);
    expect(interop.tracks.filter((t) => t.kind === 'audio')).toHaveLength(1);
  });
});