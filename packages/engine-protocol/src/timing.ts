import {
  beatRangeToSamples,
  beatsToSamplesConstant,
  beatsToSamplesWithTempoMap,
  type TempoEvent,
} from '@reeldemo/core';

export { beatRangeToSamples, beatsToSamplesWithTempoMap };

/**
 * Convert musical time in beats to sample indices at a fixed sample rate and tempo.
 * For variable tempo, use {@link beatsToSamplesWithTempoMap}.
 */
export function beatsToSamples(beat: number, tempoBpm: number, sampleRate: number): number {
  return beatsToSamplesConstant(beat, tempoBpm, sampleRate);
}

export function projectTempoMap(tempoMap: TempoEvent[]): TempoEvent[] {
  return tempoMap;
}