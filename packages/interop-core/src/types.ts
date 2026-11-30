/**
 * Canonical interchange types for format packages (I2 MIDI, I5 DAWproject, …).
 * Map fields align with `@reeldemo/core` schema v3; IDs are assigned when merging into a Project.
 */

export interface InteropTempoEvent {
  positionBeat: number;
  bpm: number;
}

export interface InteropTimeSignatureEvent {
  positionBar: number;
  numerator: number;
  denominator: number;
}

export interface InteropMarker {
  positionBeat: number;
  name: string;
  color?: string;
}

export interface InteropMidiNote {
  pitch: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  channel?: number;
}

export interface InteropMidiClip {
  name: string;
  startBeat: number;
  lengthBeats: number;
  notes: InteropMidiNote[];
}

export interface InteropAudioClip {
  name: string;
  startBeat: number;
  lengthBeats: number;
  sourcePath: string;
  offsetSamples: number;
  lengthSamples: number;
  gain: number;
  sampleRate?: number;
}

export type InteropClip =
  | { kind: 'midi'; clip: InteropMidiClip }
  | { kind: 'audio'; clip: InteropAudioClip };

/** Track kind in foreign projects; `audio` maps to core `TrackType` `audio`. */
export type InteropTrackKind = 'midi' | 'audio' | 'drums' | 'bass' | 'synth';

export interface InteropTrack {
  name: string;
  kind: InteropTrackKind;
  color?: string;
  volume?: number;
  pan?: number;
  muted?: boolean;
  clips: InteropClip[];
}

export interface InteropProject {
  name?: string;
  tempoEvents: InteropTempoEvent[];
  timeSignatureEvents: InteropTimeSignatureEvent[];
  markers: InteropMarker[];
  tracks: InteropTrack[];
}

export function createEmptyInteropProject(name?: string): InteropProject {
  return {
    name,
    tempoEvents: [{ positionBeat: 0, bpm: 120 }],
    timeSignatureEvents: [{ positionBar: 0, numerator: 4, denominator: 4 }],
    markers: [],
    tracks: [],
  };
}