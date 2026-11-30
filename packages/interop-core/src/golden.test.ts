import { describe, expect, it } from 'vitest';

import './init.js';
import { runGoldenRoundTrip } from './golden.js';
import { getInteropRegistry } from './registry.js';
import type { InteropProject } from './types.js';

function fixtureProject(): InteropProject {
  return {
    name: 'Golden',
    tempoEvents: [{ beat: 0, bpm: 110 }],
    timeSignatureEvents: [{ beat: 0, numerator: 4, denominator: 4 }],
    markers: [],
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
    ],
  };
}

describe('golden round trip harness', () => {
  it('round-trips reel-interop-json', () => {
    const registry = getInteropRegistry();
    const exported = registry.exportBytes('fixture.reelinterop', fixtureProject());
    const result = runGoldenRoundTrip(registry, {
      name: 'reel-interop-json',
      fileName: 'fixture.reelinterop',
      input: exported.data,
      assertInteropEqual: (a, b) => {
        expect(a.name).toBe(b.name);
        expect(a.tracks.length).toBe(b.tracks.length);
        expect(a.tracks[0].clips[0].kind).toBe('midi');
      },
    });
    expect(result.roundTripBytesLength).toBeGreaterThan(10);
  });
});