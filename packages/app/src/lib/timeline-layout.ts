/** Matches `.timeline__track { grid-template-columns: 120px 1fr }`. */
export const TIMELINE_TRACK_HEADER_PX = 120;

export const TIMELINE_PX_PER_BEAT = 18;

export function timelineClipOriginLeftPx(): number {
  return TIMELINE_TRACK_HEADER_PX;
}

/** Playhead / clip x for a beat (clips lane origin). */
export function playheadLeftPx(beat: number): number {
  return TIMELINE_TRACK_HEADER_PX + beat * TIMELINE_PX_PER_BEAT;
}