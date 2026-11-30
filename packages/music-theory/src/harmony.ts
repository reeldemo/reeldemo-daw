/**
 * Key/mode-aware harmony — ported from reeldemo-ableton `engine/harmony.py` (MIT).
 */

export const NOTE_SEMITONE: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

export const MODE_INTERVALS: Record<string, number[]> = {
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  natural_minor: [0, 2, 3, 5, 7, 8, 10],
  harmonic_minor: [0, 2, 3, 5, 7, 8, 11],
  melodic_minor: [0, 2, 3, 5, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

const PROGRESSION_BY_MODE: Record<string, number[][]> = {
  phrygian: [
    [0, 5, 3, 6],
    [0, 1, 5, 3],
  ],
  dorian: [
    [0, 5, 2, 4],
    [0, 3, 5, 2],
  ],
  aeolian: [
    [0, 5, 3, 4],
    [0, 2, 5, 3],
  ],
  natural_minor: [
    [0, 5, 3, 4],
    [0, 2, 5, 3],
  ],
  harmonic_minor: [
    [0, 5, 3, 4],
    [0, 1, 5, 3],
  ],
  melodic_minor: [
    [0, 5, 3, 4],
    [0, 2, 4, 5],
  ],
  mixolydian: [
    [0, 4, 5, 3],
    [0, 5, 4, 2],
  ],
  lydian: [
    [0, 4, 2, 5],
    [0, 3, 4, 2],
  ],
  locrian: [
    [0, 1, 5, 3],
    [0, 5, 1, 4],
  ],
  ionian: [
    [0, 5, 3, 4],
    [0, 4, 5, 3],
  ],
  major: [
    [0, 5, 3, 4],
    [0, 4, 5, 3],
  ],
  minor: [
    [0, 5, 3, 4],
    [0, 2, 5, 3],
  ],
};

export function normalizeMode(mode: string): string {
  const m = (mode || 'aeolian').toLowerCase().replace(/-/g, '_').replace(/ /g, '_');
  if (MODE_INTERVALS[m]) return m;
  if (m === 'min') return 'aeolian';
  if (m === 'maj') return 'ionian';
  return 'aeolian';
}

export function parseKeyGuess(
  keyGuess: string,
  defaultKey = 'A',
  defaultMode = 'aeolian',
): { key: string; mode: string } {
  const text = (keyGuess || '').trim();
  if (!text) {
    return { key: defaultKey, mode: normalizeMode(defaultMode) };
  }

  let mode = defaultMode;
  const low = text.toLowerCase();
  for (const name of Object.keys(MODE_INTERVALS)) {
    if (low.includes(name.replace('_', ' ')) || low.includes(name)) {
      mode = name;
      break;
    }
  }
  if (low.includes('major') && ['aeolian', 'minor', 'natural_minor'].includes(mode)) {
    mode = 'ionian';
  }
  if (low.includes('minor') && ['ionian', 'major'].includes(mode)) {
    mode = 'aeolian';
  }

  const m = text.match(/\b([A-G](?:#|b)?)\b/i);
  let key = m?.[1]?.toUpperCase() ?? defaultKey;
  if (key.length === 2 && key.endsWith('B') && 'ABDEFG'.includes(key[0] ?? '')) {
    key = `${key[0]}b`;
  }
  return { key, mode: normalizeMode(mode) };
}

export function keyToMidiRoot(key: string, octave = 3): number {
  let k = key.trim();
  if (!(k in NOTE_SEMITONE)) {
    k = k[0]?.toUpperCase() ?? 'A';
  }
  return 12 * (octave + 1) + (NOTE_SEMITONE[k] ?? 9);
}

export function scalePitches(key: string, mode: string, lowMidi: number, highMidi: number): number[] {
  const modeN = normalizeMode(mode);
  const intervals = MODE_INTERVALS[modeN] ?? MODE_INTERVALS.aeolian;
  const root = keyToMidiRoot(key, 2);
  const out: number[] = [];
  for (let base = root; base <= highMidi + 12; base += 12) {
    for (const step of intervals) {
      const p = base + step;
      if (p >= lowMidi && p <= highMidi) out.push(p);
    }
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

export function snapPitchToKey(pitch: number, key: string, mode: string): number {
  const pool = scalePitches(key, mode, 0, 127);
  if (!pool.length) return pitch;
  let best = pool[0]!;
  let bestDist = Math.abs(pitch - best);
  for (const p of pool) {
    const d = Math.abs(pitch - p);
    if (d < bestDist) {
      best = p;
      bestDist = d;
    }
  }
  return best;
}

/** Voice-leading helper: pick scale pitch closest to previous note while staying in range. */
export function voiceLeadPitch(
  targetPitch: number,
  previousPitch: number | undefined,
  key: string,
  mode: string,
  range: { min: number; max: number },
): number {
  const snapped = snapPitchToKey(targetPitch, key, mode);
  const pool = scalePitches(key, mode, range.min, range.max);
  if (!pool.length) return Math.min(range.max, Math.max(range.min, snapped));

  const candidates = pool.filter((p) => p >= range.min && p <= range.max);
  if (!previousPitch) {
    return candidates.reduce(
      (best, p) => (Math.abs(p - snapped) < Math.abs(best - snapped) ? p : best),
      candidates[0] ?? snapped,
    );
  }

  return candidates.reduce(
    (best, p) => (Math.abs(p - previousPitch) < Math.abs(best - previousPitch) ? p : best),
    candidates[0] ?? snapped,
  );
}

export function harmonyPlan(options: {
  key?: string;
  mode?: string;
  seed?: number;
  keyGuess?: string;
}): { key: string; mode: string; chordRootsMidi: number[] } {
  const parsed = options.keyGuess
    ? parseKeyGuess(options.keyGuess, options.key ?? 'A', options.mode ?? 'aeolian')
    : null;
  const key = options.key ?? parsed?.key ?? 'A';
  const mode = normalizeMode(options.mode ?? parsed?.mode ?? 'aeolian');
  const seed = options.seed ?? 0;

  const modeN = normalizeMode(mode);
  const templates = PROGRESSION_BY_MODE[modeN] ?? PROGRESSION_BY_MODE.aeolian;
  const degrees = templates[seed % templates.length]!;
  const rootMidi = keyToMidiRoot(key, 3);
  const intervals = MODE_INTERVALS[modeN] ?? MODE_INTERVALS.aeolian;
  const chordRootsMidi = degrees.map((deg) => rootMidi + intervals[deg % intervals.length]!);

  return { key, mode, chordRootsMidi };
}