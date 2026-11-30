/**
 * Post-process symbolic sketch notes — quantize, key snap, range checks, GM drums.
 */

import { snapDrumToGm } from './drums.js';
import { snapPitchToKey, voiceLeadPitch } from './harmony.js';

export interface SymbolicNote {
  pitch: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
}

export type TrackKind = 'drums' | 'bass' | 'synth' | 'audio';

export interface PostProcessOptions {
  key: string;
  mode: string;
  gridBeats?: number;
  trackKindById?: Record<string, TrackKind>;
}

const RANGE_BY_KIND: Record<TrackKind, { min: number; max: number }> = {
  drums: { min: 35, max: 51 },
  bass: { min: 28, max: 55 },
  synth: { min: 48, max: 84 },
  audio: { min: 0, max: 127 },
};

function quantizeBeat(value: number, grid: number): number {
  if (grid <= 0) return value;
  return Math.round(value / grid) * grid;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function postProcessNotes(
  notes: SymbolicNote[],
  trackKind: TrackKind,
  options: PostProcessOptions,
): SymbolicNote[] {
  const grid = options.gridBeats ?? (trackKind === 'drums' ? 0.125 : 0.25);
  const range = RANGE_BY_KIND[trackKind];
  let prevMelodic: number | undefined;

  return notes.map((note) => {
    const startBeat = Math.max(0, quantizeBeat(note.startBeat, grid));
    const durationBeats = Math.max(grid, quantizeBeat(note.durationBeats, grid));
    let pitch = note.pitch;

    if (trackKind === 'drums') {
      pitch = snapDrumToGm(pitch);
    } else {
      pitch = voiceLeadPitch(pitch, prevMelodic, options.key, options.mode, range);
      pitch = snapPitchToKey(pitch, options.key, options.mode);
      pitch = clamp(pitch, range.min, range.max);
      prevMelodic = pitch;
    }

    return {
      pitch: Math.round(pitch),
      startBeat,
      durationBeats,
      velocity: clamp(Math.round(note.velocity), 1, 127),
    };
  });
}

export interface SymbolicSketchLike {
  tempo?: number;
  tracks: Array<{ id: string; name: string; type?: TrackKind; presetId?: string }>;
  clips: Array<{
    id: string;
    trackId: string;
    notes: SymbolicNote[];
    startBeat: number;
    lengthBeats: number;
  }>;
}

export function inferTrackKind(track: { name: string; type?: TrackKind }): TrackKind {
  if (track.type) return track.type;
  const low = track.name.toLowerCase();
  if (/\bdrum/.test(low)) return 'drums';
  if (/\bbass/.test(low)) return 'bass';
  return 'synth';
}

export function postProcessSketch<T extends SymbolicSketchLike>(
  sketch: T,
  options: Partial<PostProcessOptions> & { key: string; mode: string },
): T {
  const kindByTrack = new Map<string, TrackKind>();
  for (const tr of sketch.tracks) {
    kindByTrack.set(tr.id, inferTrackKind(tr));
  }

  const clips = sketch.clips.map((clip) => {
    const kind = kindByTrack.get(clip.trackId) ?? 'synth';
    return {
      ...clip,
      notes: postProcessNotes(clip.notes, kind, {
        key: options.key,
        mode: options.mode,
        gridBeats: options.gridBeats,
        trackKindById: Object.fromEntries(kindByTrack),
      }),
    };
  });

  return { ...sketch, clips };
}