import type { InstrumentPresetId, TrackInstrument, TrackType } from './types.js';

export const DEFAULT_SAMPLE_RATE = 44100;

const PRESET_BY_TRACK_TYPE: Record<TrackType, InstrumentPresetId> = {
  synth: 'synth.basic',
  drums: 'drums.basic',
  bass: 'bass.basic',
  audio: 'synth.basic',
};

export function presetIdForTrackType(type: TrackType): InstrumentPresetId {
  return PRESET_BY_TRACK_TYPE[type];
}

export function defaultInstrumentForTrackType(type: TrackType): TrackInstrument {
  return { presetId: presetIdForTrackType(type), params: {} };
}

export function inferTrackTypeFromName(name: string): TrackType {
  const lower = name.trim().toLowerCase();
  if (/\b(audio|sample|vocal)\b/.test(lower)) return 'audio';
  if (/\bdrum(s)?\b/.test(lower)) return 'drums';
  if (/\bbass\b/.test(lower)) return 'bass';
  return 'synth';
}

export function isInstrumentPresetId(value: string): value is InstrumentPresetId {
  return value === 'synth.basic' || value === 'drums.basic' || value === 'bass.basic';
}