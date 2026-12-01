import type { SketchNote } from './sketch-schema.js';

export type CompactNoteTuple = [number, number, number, number];

const ROLE_PRESETS: Record<string, 'bass.basic' | 'drums.basic' | 'synth.basic'> = {
  bass: 'bass.basic',
  drums: 'drums.basic',
  synth: 'synth.basic',
};

export function sanitizeHexColor(color: unknown): string {
  if (typeof color !== 'string') return '#6b7280';
  const trimmed = color.trim();
  const m8 = /^#([0-9a-fA-F]{8})$/.exec(trimmed);
  if (m8) return `#${m8[1]!.slice(0, 6)}`;
  const m6 = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  if (m6) return trimmed;
  return '#6b7280';
}

export function isCompactNoteTuple(value: unknown): value is CompactNoteTuple {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isCompactTrackRow(item: unknown): boolean {
  if (!isRecord(item)) return false;
  if (!Array.isArray(item.notes)) return false;
  if (item.notes.length === 0) return false;
  return item.notes.every(isCompactNoteTuple);
}

export function isCompactSketchPayload(data: unknown): boolean {
  if (!isRecord(data)) return false;
  const tracks = data.tracks;
  if (!Array.isArray(tracks) || tracks.length === 0) return false;
  return tracks.every(isCompactTrackRow);
}

function slugId(name: string, index: number): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24);
  return `trk_${base || 'part'}_${index}`;
}

function roleToType(role: string): 'bass' | 'drums' | 'synth' | 'audio' {
  if (role === 'bass') return 'bass';
  if (role === 'drums' || role === 'beat' || role === 'drum') return 'drums';
  if (role === 'audio') return 'audio';
  return 'synth';
}

function tupleToNote(tuple: CompactNoteTuple): SketchNote {
  const [pitch, startBeat, durationBeats, velocity] = tuple;
  return {
    pitch: Math.round(pitch),
    startBeat,
    durationBeats,
    velocity: Math.max(1, Math.min(127, Math.round(velocity))),
  };
}

/** Convert compact notes-first sketch JSON into legacy sketch object shape (pre-Zod). */
export function compactSketchToLegacyObject(data: Record<string, unknown>): Record<string, unknown> {
  const tracksIn = Array.isArray(data.tracks) ? data.tracks : [];
  const tracksOut: unknown[] = [];
  const clipsOut: unknown[] = [];

  tracksIn.forEach((raw, index) => {
    if (!isRecord(raw) || !isCompactTrackRow(raw)) return;
    const name = typeof raw.name === 'string' ? raw.name : `Track ${index + 1}`;
    const role = typeof raw.role === 'string' ? raw.role : name;
    const trackId = typeof raw.id === 'string' ? raw.id : slugId(name, index);
    const type = roleToType(role);
    const color =
      typeof raw.color === 'string' && raw.color.trim()
        ? sanitizeHexColor(raw.color)
        : roleToType(role) === 'bass'
          ? '#E07A3C'
          : roleToType(role) === 'drums'
            ? '#3C9BE0'
            : '#6b7280';
    tracksOut.push({
      id: trackId,
      name,
      color,
      type,
      presetId: ROLE_PRESETS[type] ?? 'synth.basic',
    });

    const notes = (raw.notes as CompactNoteTuple[]).map(tupleToNote);
    const starts = notes.map((n) => n.startBeat);
    const ends = notes.map((n) => n.startBeat + n.durationBeats);
    const startBeat = Math.min(...starts);
    const endBeat = Math.max(...ends);
    clipsOut.push({
      id: `${trackId}_clip`,
      name,
      kind: 'midi',
      trackId,
      startBeat,
      lengthBeats: Math.max(0.25, endBeat - startBeat),
      notes,
    });
  });

  return {
    summary: typeof data.summary === 'string' ? data.summary : '',
    tempo: typeof data.tempo === 'number' ? data.tempo : undefined,
    key: typeof data.key === 'string' ? data.key : undefined,
    mode: typeof data.mode === 'string' ? data.mode : undefined,
    tracks: tracksOut,
    clips: clipsOut,
  };
}

/** Rough token estimate (chars/4) for prompt budgeting tests. */
export function estimateTokenCount(text: string): number {
  return Math.ceil(text.length / 4);
}