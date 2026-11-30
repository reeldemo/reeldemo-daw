/** Schema version for on-disk project JSON. Bump on breaking changes. */
export const PROJECT_SCHEMA_VERSION = 3;

export const SCHEMA_V2_VERSION = 2;

export const LEGACY_PROJECT_SCHEMA_VERSION = 1;

export type ActorKind = 'user' | 'ai' | 'agent';

export interface Actor {
  kind: ActorKind;
  id: string;
  displayName: string;
}

export interface TimeSignature {
  numerator: number;
  denominator: number;
}

export interface MidiNote {
  id: string;
  pitch: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
}

export type ClipKind = 'midi' | 'audio';

export type TrackType = 'synth' | 'drums' | 'bass' | 'audio';

export type InstrumentPresetId = 'synth.basic' | 'drums.basic' | 'bass.basic';

export interface TrackInstrument {
  presetId: InstrumentPresetId;
  params: Record<string, number>;
}

export interface ClipBase {
  id: string;
  name: string;
  trackId: string;
  startBeat: number;
  lengthBeats: number;
}

export interface MidiClip extends ClipBase {
  kind: 'midi';
  notes: MidiNote[];
}

export interface AudioClip extends ClipBase {
  kind: 'audio';
  sourcePath: string;
  offsetSamples: number;
  lengthSamples: number;
  gain: number;
  /** Downsampled peaks for timeline waveform (0–1). */
  waveformPeaks?: number[];
  /** Original import filename (reference only). */
  originalFileName?: string;
}

export type Clip = MidiClip | AudioClip;

export function isMidiClip(clip: Clip): clip is MidiClip {
  return clip.kind === 'midi';
}

export function isAudioClip(clip: Clip): clip is AudioClip {
  return clip.kind === 'audio';
}

export interface Track {
  id: string;
  name: string;
  type: TrackType;
  color: string;
  muted: boolean;
  solo: boolean;
  volume: number;
  pan: number;
  instrument: TrackInstrument;
  clipIds: string[];
}

export type SlotLaunchState = 'empty' | 'queued' | 'playing';

export interface SessionSlot {
  slotIndex: number;
  clipId: string | null;
  launchState: SlotLaunchState;
}

export interface SessionTrackRow {
  trackId: string;
  slots: SessionSlot[];
}

export interface SessionView {
  quantizeBeats: number;
  globalQuantize: boolean;
  rows: SessionTrackRow[];
}

/** Tempo change at a musical beat position (first event must be at beat 0). */
export interface TempoEvent {
  id: string;
  positionBeat: number;
  bpm: number;
}

/** Time signature change at a bar index (0-based; first event must be at bar 0). */
export interface TimeSignatureEvent {
  id: string;
  positionBar: number;
  numerator: number;
  denominator: number;
}

export interface Marker {
  id: string;
  name: string;
  positionBeat: number;
  color?: string;
}

export interface Project {
  schemaVersion: typeof PROJECT_SCHEMA_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** Convenience mirror of the tempo map event at beat 0. */
  tempo: number;
  /** Convenience mirror of the time-signature map event at bar 0. */
  timeSignature: TimeSignature;
  tempoMap: TempoEvent[];
  timeSignatureMap: TimeSignatureEvent[];
  markers: Marker[];
  tracks: Track[];
  clips: Record<string, Clip>;
  session?: SessionView;
}

export interface ProjectDocument {
  project: Project;
}