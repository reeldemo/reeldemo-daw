import { beatsToSamplesWithTempoMap, type TempoEvent } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { DEFAULT_SAMPLE_RATE } from './constants.js';
import { beatsToSamples, beatsToSamplesWithTempoMap as fromTiming } from './timing.js';

describe('beatsToSamples', () => {
  it('converts one beat at 120 BPM and 44100 Hz', () => {
    expect(beatsToSamples(1, 120, DEFAULT_SAMPLE_RATE)).toBe(22_050);
  });

  it('converts four beats at 60 BPM', () => {
    expect(beatsToSamples(4, 60, 48_000)).toBe(192_000);
  });

  it('rejects non-positive tempo', () => {
    expect(() => beatsToSamples(1, 0, 44_100)).toThrow(/tempo/i);
  });
});

describe('tempo map re-export', () => {
  it('honours 120→60 bpm change via engine-protocol entry', () => {
    const map: TempoEvent[] = [
      { id: 'a', positionBeat: 0, bpm: 120 },
      { id: 'b', positionBeat: 4, bpm: 60 },
    ];
    const at4 = fromTiming(4, map, DEFAULT_SAMPLE_RATE);
    const at8 = fromTiming(8, map, DEFAULT_SAMPLE_RATE);
    expect(at8 - at4).toBe(beatsToSamplesWithTempoMap(4, [{ id: 'x', positionBeat: 0, bpm: 60 }], DEFAULT_SAMPLE_RATE));
  });
});