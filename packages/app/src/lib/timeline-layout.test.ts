import { describe, expect, it } from 'vitest';

import { playheadLeftPx, timelineClipOriginLeftPx } from './timeline-layout.js';

describe('timeline layout', () => {
  it('aligns beat 0 playhead with the clips lane origin', () => {
    expect(playheadLeftPx(0)).toBe(timelineClipOriginLeftPx());
    expect(playheadLeftPx(4)).toBe(timelineClipOriginLeftPx() + 4 * 18);
  });
});