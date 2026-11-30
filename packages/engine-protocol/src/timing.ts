/**
 * Convert musical time in beats to sample indices at a fixed sample rate and tempo.
 * This is the single canonical tempo→sample conversion for engine sync and mocks.
 */
export function beatsToSamples(beat: number, tempoBpm: number, sampleRate: number): number {
  if (tempoBpm <= 0) throw new Error('tempoBpm must be positive');
  if (sampleRate <= 0) throw new Error('sampleRate must be positive');
  return Math.round((beat * 60 * sampleRate) / tempoBpm);
}