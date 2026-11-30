import { describe, expect, it } from 'vitest';

import { postProcessNotes } from './post-process.js';

describe('postProcessNotes', () => {
  it('snaps drums to GM and quantizes', () => {
    const out = postProcessNotes(
      [{ pitch: 37, startBeat: 0.03, durationBeats: 0.2, velocity: 200 }],
      'drums',
      { key: 'A', mode: 'aeolian' },
    );
    expect(out[0]?.pitch).toBe(36);
    expect(out[0]?.startBeat).toBe(0);
    expect(out[0]?.velocity).toBe(127);
  });

  it('snaps bass to key range', () => {
    const out = postProcessNotes(
      [{ pitch: 80, startBeat: 1.1, durationBeats: 0.3, velocity: 90 }],
      'bass',
      { key: 'A', mode: 'aeolian' },
    );
    expect(out[0]!.pitch).toBeLessThanOrEqual(55);
    expect(out[0]!.pitch).toBeGreaterThanOrEqual(28);
  });
});