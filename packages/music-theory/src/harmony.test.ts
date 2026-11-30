import { describe, expect, it } from 'vitest';

import { harmonyPlan, parseKeyGuess, snapPitchToKey } from './harmony.js';

describe('harmony', () => {
  it('parses key guesses', () => {
    expect(parseKeyGuess('A minor').key).toBe('A');
    expect(parseKeyGuess('A minor').mode).toBe('minor');
    expect(parseKeyGuess('F phrygian').mode).toBe('phrygian');
  });

  it('builds chord roots for mode', () => {
    const plan = harmonyPlan({ key: 'A', mode: 'aeolian', seed: 0 });
    expect(plan.chordRootsMidi.length).toBe(4);
  });

  it('snaps pitch to scale', () => {
    const snapped = snapPitchToKey(61, 'A', 'aeolian');
    expect([60, 62, 63]).toContain(snapped);
  });
});