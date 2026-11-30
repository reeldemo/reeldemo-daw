import type { InstrumentPresetId, TrackType } from '@reeldemo/core';

const DRUMS_CHANNEL = 9; // MIDI channel 10

export interface GmTrackMapping {
  trackType: TrackType;
  presetId: InstrumentPresetId;
  label: string;
}

export function mapGmToTrack(channel: number, programNumber?: number): GmTrackMapping {
  if (channel === DRUMS_CHANNEL) {
    return {
      trackType: 'drums',
      presetId: 'drums.basic',
      label: 'GM drums (channel 10)',
    };
  }
  const program = programNumber ?? 0;
  if (program >= 32 && program <= 39) {
    return {
      trackType: 'bass',
      presetId: 'bass.basic',
      label: `GM program ${program} → bass`,
    };
  }
  if ((program >= 0 && program <= 7) || (program >= 80 && program <= 95)) {
    return {
      trackType: 'synth',
      presetId: 'synth.basic',
      label: `GM program ${program} → synth`,
    };
  }
  return {
    trackType: 'synth',
    presetId: 'synth.basic',
    label: `GM program ${program} → synth (default)`,
  };
}