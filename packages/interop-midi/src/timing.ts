import type { InteropProject } from '@reeldemo/interop-core';

export const DEFAULT_MICROSECONDS_PER_BEAT = 500_000;

export function beatsPerBar(numerator: number, denominator: number): number {
  return numerator * (4 / denominator);
}

export interface SmfRawTimeSignature {
  beat: number;
  numerator: number;
  denominator: number;
}

/** SMF time signature meta is beat-addressed; core uses bar index. */
export function smfBeatToPositionBar(rawTs: SmfRawTimeSignature[], targetBeat: number): number {
  const sorted = [...rawTs].sort((a, b) => a.beat - b.beat);
  if (sorted.length === 0) return Math.floor(targetBeat / 4);
  let bar = 0;
  let beatPos = 0;
  let tsIdx = 0;
  while (beatPos < targetBeat) {
    const ts = sorted[tsIdx];
    const nextChange = sorted[tsIdx + 1]?.beat ?? Number.POSITIVE_INFINITY;
    const bpb = beatsPerBar(ts.numerator, ts.denominator);
    while (beatPos < targetBeat && beatPos < nextChange) {
      beatPos += bpb;
      bar += 1;
    }
    if (nextChange <= targetBeat && sorted[tsIdx + 1]) {
      tsIdx += 1;
    } else {
      break;
    }
  }
  return targetBeat === 0 ? 0 : bar;
}

export function positionBarToSmfBeat(interop: InteropProject, positionBar: number): number {
  const sorted = [...interop.timeSignatureEvents].sort((a, b) => a.positionBar - b.positionBar);
  if (sorted.length === 0) return positionBar * 4;
  let beat = 0;
  let bar = 0;
  let tsIndex = 0;
  while (bar < positionBar) {
    const ts = sorted[tsIndex];
    const nextTs = sorted[tsIndex + 1];
    const segmentEndBar = nextTs?.positionBar ?? positionBar;
    const barsInSegment = Math.min(positionBar - bar, segmentEndBar - bar);
    beat += barsInSegment * beatsPerBar(ts.numerator, ts.denominator);
    bar += barsInSegment;
    if (nextTs && bar >= nextTs.positionBar) tsIndex += 1;
  }
  return beat;
}

export function microsecondsToBpm(microsecondsPerBeat: number): number {
  return 60_000_000 / microsecondsPerBeat;
}

/** SMF stores tempo as integer μs/beat; snap BPM for stable round-trip. */
export function bpmFromSmfTempo(microsecondsPerBeat: number): number {
  return Math.round(microsecondsToBpm(microsecondsPerBeat) * 1000) / 1000;
}

export function bpmToMicroseconds(bpm: number): number {
  return Math.round(60_000_000 / bpm);
}

export function tickToBeat(tick: number, ppq: number): number {
  return tick / ppq;
}

export function beatToTick(beat: number, ppq: number): number {
  return Math.round(beat * ppq);
}