/**
 * GM drum map and drum-pattern helpers — ported from reeldemo-ableton
 * `prototype_sound_generator.py` (DRUM_KIT_MAP) and `engine/drum_design.py`.
 */

export const DRUM_KICK = 36;
export const DRUM_CLAP = 39;
export const DRUM_CHH = 42;
export const DRUM_LOW_TOM = 45;
export const DRUM_OHH = 46;
export const DRUM_MID_TOM = 48;

export const GM_DRUM_PITCHES = new Set<number>([
  DRUM_KICK,
  DRUM_CLAP,
  DRUM_CHH,
  DRUM_LOW_TOM,
  DRUM_OHH,
  DRUM_MID_TOM,
]);

export const DRUM_PITCH_ALIASES: Record<number, number> = {
  35: DRUM_KICK,
  38: DRUM_CLAP,
  40: DRUM_CLAP,
  44: DRUM_CHH,
  47: DRUM_MID_TOM,
  49: DRUM_OHH,
  50: DRUM_MID_TOM,
};

export function snapDrumToGm(pitch: number): number {
  if (GM_DRUM_PITCHES.has(pitch)) return pitch;
  const alias = DRUM_PITCH_ALIASES[pitch];
  if (alias) return alias;
  if (pitch < 40) return DRUM_KICK;
  if (pitch < 43) return DRUM_CHH;
  if (pitch < 46) return DRUM_LOW_TOM;
  if (pitch < 48) return DRUM_OHH;
  return DRUM_MID_TOM;
}

export function isDrumPitch(pitch: number): boolean {
  return pitch >= 35 && pitch <= 51;
}