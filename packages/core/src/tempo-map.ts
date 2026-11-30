import type { TempoEvent } from './types.js';

export function sortTempoEvents(events: TempoEvent[]): TempoEvent[] {
  return [...events].sort((a, b) => a.positionBeat - b.positionBeat || a.id.localeCompare(b.id));
}

export function tempoBpmAtBeat(beat: number, tempoMap: TempoEvent[]): number {
  const sorted = sortTempoEvents(tempoMap);
  if (sorted.length === 0) throw new Error('tempoMap must not be empty');
  let bpm = sorted[0].bpm;
  for (const ev of sorted) {
    if (ev.positionBeat > beat) break;
    bpm = ev.bpm;
  }
  return bpm;
}

/**
 * Integrate musical beats to sample time using a piecewise-constant tempo map.
 */
export function beatsToSamplesWithTempoMap(
  beat: number,
  tempoMap: TempoEvent[],
  sampleRate: number,
): number {
  if (beat < 0) throw new Error('beat must be non-negative');
  if (sampleRate <= 0) throw new Error('sampleRate must be positive');
  const sorted = sortTempoEvents(tempoMap);
  if (sorted.length === 0) throw new Error('tempoMap must not be empty');
  if (sorted[0].positionBeat !== 0) {
    throw new Error('tempoMap must have an event at beat 0');
  }

  let samplePos = 0;
  let cursorBeat = 0;

  for (let i = 0; i < sorted.length; i++) {
    const ev = sorted[i];
    const nextBeat = i + 1 < sorted.length ? sorted[i + 1].positionBeat : beat;
    const segmentEnd = Math.min(beat, nextBeat);
    if (segmentEnd <= cursorBeat) continue;
    const bpm = ev.bpm;
    if (bpm <= 0) throw new Error('tempo bpm must be positive');
    const segmentBeats = segmentEnd - cursorBeat;
    samplePos += (segmentBeats * 60 * sampleRate) / bpm;
    cursorBeat = segmentEnd;
    if (cursorBeat >= beat) break;
  }

  return Math.round(samplePos);
}

export function beatRangeToSamples(
  startBeat: number,
  lengthBeats: number,
  tempoMap: TempoEvent[],
  sampleRate: number,
): { startSample: number; lengthSamples: number } {
  const endBeat = startBeat + lengthBeats;
  const startSample = beatsToSamplesWithTempoMap(startBeat, tempoMap, sampleRate);
  const endSample = beatsToSamplesWithTempoMap(endBeat, tempoMap, sampleRate);
  return { startSample, lengthSamples: Math.max(1, endSample - startSample) };
}

/** Constant-tempo fallback (single BPM). */
export function beatsToSamplesConstant(beat: number, tempoBpm: number, sampleRate: number): number {
  if (tempoBpm <= 0) throw new Error('tempoBpm must be positive');
  if (sampleRate <= 0) throw new Error('sampleRate must be positive');
  return Math.round((beat * 60 * sampleRate) / tempoBpm);
}