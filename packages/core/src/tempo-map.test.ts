import { describe, expect, it } from 'vitest';

import { DEFAULT_SAMPLE_RATE } from './instrument.js';
import {
  beatRangeToSamples,
  beatsToSamplesConstant,
  beatsToSamplesWithTempoMap,
  sortTempoEvents,
} from './tempo-map.js';
import type { TempoEvent } from './types.js';

describe('beatsToSamplesWithTempoMap', () => {
  it('matches constant tempo when map has a single event', () => {
    const map: TempoEvent[] = [{ id: 'a', positionBeat: 0, bpm: 120 }];
    expect(beatsToSamplesWithTempoMap(4, map, DEFAULT_SAMPLE_RATE)).toBe(
      beatsToSamplesConstant(4, 120, DEFAULT_SAMPLE_RATE),
    );
  });

  it('integrates a 120→60 BPM change at beat 4', () => {
    const map: TempoEvent[] = [
      { id: 'a', positionBeat: 0, bpm: 120 },
      { id: 'b', positionBeat: 4, bpm: 60 },
    ];
    const at4 = beatsToSamplesWithTempoMap(4, map, DEFAULT_SAMPLE_RATE);
    expect(at4).toBe(beatsToSamplesConstant(4, 120, DEFAULT_SAMPLE_RATE));
    const at8 = beatsToSamplesWithTempoMap(8, map, DEFAULT_SAMPLE_RATE);
    const secondHalf = beatsToSamplesConstant(4, 60, DEFAULT_SAMPLE_RATE);
    expect(at8).toBe(at4 + secondHalf);
  });

  it('beatRangeToSamples honours tempo map across note boundaries', () => {
    const map: TempoEvent[] = [
      { id: 'a', positionBeat: 0, bpm: 120 },
      { id: 'b', positionBeat: 2, bpm: 60 },
    ];
    const { startSample, lengthSamples } = beatRangeToSamples(1, 3, map, DEFAULT_SAMPLE_RATE);
    const end = startSample + lengthSamples;
    expect(end).toBe(beatsToSamplesWithTempoMap(4, map, DEFAULT_SAMPLE_RATE));
  });

  it('sorts tempo events by position', () => {
    const sorted = sortTempoEvents([
      { id: 'b', positionBeat: 4, bpm: 90 },
      { id: 'a', positionBeat: 0, bpm: 120 },
    ]);
    expect(sorted[0].positionBeat).toBe(0);
  });
});