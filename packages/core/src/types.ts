/** Schema version for on-disk project JSON. Bump on breaking changes. */
export const PROJECT_SCHEMA_VERSION = 2;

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

export type TrackType = 'synth' | 'drums' | 'bass';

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

export interface Project {
  schemaVersion: typeof PROJECT_SCHEMA_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  tempo: number;
  timeSignature: TimeSignature;
  tracks: Track[];
  clips: Record<string, Clip>;
  session?: SessionView;
}

export interface ProjectDocument {
  project: Project;
}