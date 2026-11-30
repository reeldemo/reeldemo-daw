import { describe, expect, it } from 'vitest';

import { DEFAULT_SAMPLE_RATE } from './constants.js';
import { beatsToSamples } from './timing.js';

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