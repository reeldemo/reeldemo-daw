/** Intermediate project shape for format converters (schema v3–ready; mapped to core v2 today). */

export interface InteropTempoEvent {
  beat: number;
  bpm: number;
}

export interface InteropTimeSignatureEvent {
  beat: number;
  numerator: number;
  denominator: number;
}

export interface InteropMarker {
  beat: number;
  name: string;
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

/** Track kind in foreign projects. `audio` is kept for v3; mapped with loss on v2. */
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
    tempoEvents: [{ beat: 0, bpm: 120 }],
    timeSignatureEvents: [{ beat: 0, numerator: 4, denominator: 4 }],
    markers: [],
    tracks: [],
  };
}