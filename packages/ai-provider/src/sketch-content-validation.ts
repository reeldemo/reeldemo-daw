import type { SketchContext, SketchResult } from './sketch-schema.js';

/** Reject empty or note-less sketches before staging AI Diff. */
export function validateSketchMusicalContent(
  sketch: SketchResult,
  context?: SketchContext,
): string | null {
  const totalNotes = sketch.clips.reduce((sum, clip) => sum + clip.notes.length, 0);
  if (totalNotes < 1) {
    return 'sketch must include at least one MIDI note';
  }

  const existing = new Set(context?.existingTracks?.map((t) => t.id) ?? []);
  for (const track of sketch.tracks) {
    if (existing.has(track.id)) continue;
    const trackClips = sketch.clips.filter((c) => c.trackId === track.id);
    const trackNotes = trackClips.reduce((sum, c) => sum + c.notes.length, 0);
    if (trackClips.length < 1 || trackNotes < 1) {
      return `track "${track.name}" (${track.id}) must include at least one clip with notes`;
    }
  }
  return null;
}