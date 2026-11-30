/** Schema version for on-disk project JSON. Bump on breaking changes. */
export const PROJECT_SCHEMA_VERSION = 1;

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

export interface Clip {
  id: string;
  name: string;
  kind: ClipKind;
  trackId: string;
  startBeat: number;
  lengthBeats: number;
  notes: MidiNote[];
}

export interface Track {
  id: string;
  name: string;
  color: string;
  muted: boolean;
  solo: boolean;
  volume: number;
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