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
  return (
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.color === 'string' &&
    !('trackId' in item)
  );
}

function looksLikeSketchObject(item: unknown): boolean {
  return isRecord(item) && (Array.isArray(item.tracks) || Array.isArray(item.clips));
}

const WRAPPER_KEYS = ['result', 'data', 'output', 'response', 'sketch'] as const;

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
      return { summary: 'AI sketch', tracks: [], clips: data };
    }
    if (data.length > 0 && data.every(looksLikeTrack)) {
      return { summary: 'AI sketch', tracks: data, clips: [] };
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

  return data;
}

export function parseAndNormalizeSketchCompletion(content: string): unknown {
  return normalizeSymbolicSketchPayload(parseSketchModelContent(content));
}

export function truncateForAiLog(text: string, maxBytes = 2048): string {
  if (text.length <= maxBytes) return text;
  return `${text.slice(0, maxBytes)}…`;
}