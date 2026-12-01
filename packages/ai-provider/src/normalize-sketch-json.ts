import {
  compactSketchToLegacyObject,
  isCompactSketchPayload,
  sanitizeHexColor,
} from './compact-sketch.js';

/** Top-level keys for symbolic sketch JSON (must match `sketchResultSchema`). */
export const SYMBOLIC_SKETCH_ROOT_KEYS = [
  'summary',
  'tracks',
  'clips',
  'tempo',
  'key',
  'mode',
  'notes',
] as const;

const RETIRED_DEFAULT_SUMMARY = 'AI sketch';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function stripJsonCodeFence(text: string): string {
  let trimmed = text.trim();
  const wrapped = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (wrapped) return wrapped[1]!.trim();
  if (trimmed.startsWith('```')) {
    trimmed = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
  }
  return trimmed.trim();
}

export function parseSketchModelContent(content: string): unknown {
  return JSON.parse(stripJsonCodeFence(content));
}

function looksLikeClip(item: unknown): boolean {
  return (
    isRecord(item) &&
    typeof item.trackId === 'string' &&
    typeof item.lengthBeats === 'number'
  );
}

function looksLikeTrack(item: unknown): boolean {
  return isRecord(item) && typeof item.id === 'string' && typeof item.name === 'string' && !('trackId' in item);
}

function looksLikeSketchObject(item: unknown): boolean {
  return isRecord(item) && (Array.isArray(item.tracks) || Array.isArray(item.clips));
}

function isSketchNote(item: unknown): boolean {
  return (
    isRecord(item) &&
    typeof item.pitch === 'number' &&
    typeof item.startBeat === 'number' &&
    typeof item.durationBeats === 'number'
  );
}

const WRAPPER_KEYS = ['result', 'data', 'output', 'response', 'sketch'] as const;

export function readModelSummary(data: Record<string, unknown>): string {
  if (typeof data.summary !== 'string') return '';
  const trimmed = data.summary.trim();
  if (!trimmed || trimmed === RETIRED_DEFAULT_SUMMARY) return '';
  return trimmed;
}

function sanitizeTrack(track: Record<string, unknown>, trackId: string): Record<string, unknown> {
  const rest = { ...track };
  delete rest.clips;
  delete rest.notes;
  return {
    ...rest,
    id: trackId,
    color: sanitizeHexColor(rest.color),
  };
}

function liftClip(
  raw: Record<string, unknown>,
  trackId: string,
  clipIndex: number,
): Record<string, unknown> {
  const notes = Array.isArray(raw.notes) ? raw.notes.filter(isSketchNote) : [];
  const startBeat = typeof raw.startBeat === 'number' ? raw.startBeat : 0;
  const lengthBeats =
    typeof raw.lengthBeats === 'number'
      ? raw.lengthBeats
      : notes.length
        ? Math.max(
            0.25,
            Math.max(
              ...notes
                .filter(isSketchNote)
                .map((n) => (n.startBeat as number) + (n.durationBeats as number)),
            ) - startBeat,
          )
        : 4;
  return {
    ...raw,
    id: typeof raw.id === 'string' ? raw.id : `${trackId}_clp_${clipIndex}`,
    name: typeof raw.name === 'string' ? raw.name : 'Clip',
    kind: raw.kind ?? 'midi',
    trackId: typeof raw.trackId === 'string' ? raw.trackId : trackId,
    startBeat,
    lengthBeats,
    notes,
  };
}

function clipFromTrackNotes(
  trackId: string,
  trackName: string,
  notes: unknown[],
): Record<string, unknown> {
  const midiNotes = notes.filter(isSketchNote) as Array<{
    startBeat: number;
    durationBeats: number;
  }>;
  const starts = midiNotes.map((n) => n.startBeat);
  const ends = midiNotes.map((n) => n.startBeat + n.durationBeats);
  const startBeat = starts.length ? Math.min(...starts) : 0;
  const endBeat = ends.length ? Math.max(...ends) : startBeat + 4;
  return {
    id: `${trackId}_lifted`,
    name: trackName,
    kind: 'midi',
    trackId,
    startBeat,
    lengthBeats: Math.max(0.25, endBeat - startBeat),
    notes: midiNotes,
  };
}

/** Lift `tracks[].clips[]` and track-level `notes[]` into top-level `clips`. */
export function flattenNestedSketchPayload(data: unknown): unknown {
  if (!isRecord(data)) return data;

  if (isCompactSketchPayload(data)) {
    return flattenNestedSketchPayload(compactSketchToLegacyObject(data));
  }

  const summary = readModelSummary(data);
  const tracksIn = Array.isArray(data.tracks) ? data.tracks : [];
  const clipsOut: unknown[] = Array.isArray(data.clips) ? [...data.clips] : [];
  const tracksOut: unknown[] = [];

  for (const raw of tracksIn) {
    if (!isRecord(raw)) continue;
    const trackId = typeof raw.id === 'string' ? raw.id : `trk_${tracksOut.length}`;
    const nestedClips = Array.isArray(raw.clips) ? raw.clips : [];
    const orphanNotes = Array.isArray(raw.notes) ? raw.notes : [];

    for (let i = 0; i < nestedClips.length; i++) {
      const nested = nestedClips[i];
      if (isRecord(nested)) clipsOut.push(liftClip(nested, trackId, i));
    }
    if (!nestedClips.length && orphanNotes.some(isSketchNote)) {
      clipsOut.push(
        clipFromTrackNotes(trackId, typeof raw.name === 'string' ? raw.name : 'Part', orphanNotes),
      );
    }
    tracksOut.push(sanitizeTrack(raw, trackId));
  }

  return {
    ...data,
    summary,
    tracks: tracksOut,
    clips: clipsOut,
  };
}

/**
 * Coerce provider output into the object shape expected by `sketchResultSchema`
 * (top-level arrays, common wrappers, single-element array object).
 */
export function normalizeSymbolicSketchPayload(data: unknown): unknown {
  if (typeof data === 'string') {
    try {
      return normalizeSymbolicSketchPayload(parseSketchModelContent(data));
    } catch {
      return data;
    }
  }

  if (Array.isArray(data)) {
    if (data.length === 1) {
      const only = data[0];
      if (looksLikeSketchObject(only) || looksLikeClip(only) || looksLikeTrack(only)) {
        return normalizeSymbolicSketchPayload(only);
      }
    }
    if (data.length > 0 && data.every(looksLikeClip)) {
      return flattenNestedSketchPayload({ summary: '', tracks: [], clips: data });
    }
    if (data.length > 0 && data.every(looksLikeTrack)) {
      return flattenNestedSketchPayload({ summary: '', tracks: data, clips: [] });
    }
    return data;
  }

  if (!isRecord(data)) return data;

  for (const key of WRAPPER_KEYS) {
    const inner = data[key];
    if (looksLikeSketchObject(inner)) {
      return normalizeSymbolicSketchPayload(inner);
    }
  }

  return flattenNestedSketchPayload(data);
}

export function parseAndNormalizeSketchCompletion(content: string): unknown {
  return normalizeSymbolicSketchPayload(parseSketchModelContent(content));
}

export function truncateForAiLog(text: string, maxBytes = 2048): string {
  if (text.length <= maxBytes) return text;
  return `${text.slice(0, maxBytes)}…`;
}

export function isAiDebugLoggingEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const flag = env.REELDEMO_AI_DEBUG?.trim().toLowerCase();
  return flag === '1' || flag === 'true' || flag === 'yes';
}