import { DEFAULT_SAMPLE_RATE, defaultInstrumentForTrackType, inferTrackTypeFromName } from './instrument.js';
import {
  LEGACY_PROJECT_SCHEMA_VERSION,
  PROJECT_SCHEMA_VERSION,
  type AudioClip,
  type Clip,
  type MidiClip,
  type MidiNote,
  type Project,
  type SessionView,
  type TimeSignature,
  type Track,
  type TrackType,
} from './types.js';

interface WireV1Track {
  id: string;
  name: string;
  color: string;
  muted: boolean;
  solo: boolean;
  volume: number;
  clipIds: string[];
  type?: TrackType;
}

interface WireV1Clip {
  id: string;
  name: string;
  kind: 'midi' | 'audio';
  trackId: string;
  startBeat: number;
  lengthBeats: number;
  notes?: MidiNote[];
}

export interface WireV1Project {
  schemaVersion: typeof LEGACY_PROJECT_SCHEMA_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  tempo: number;
  timeSignature: TimeSignature;
  tracks: WireV1Track[];
  clips: Record<string, WireV1Clip>;
  session?: SessionView;
}

function beatsToSamples(beats: number, tempo: number, sampleRate = DEFAULT_SAMPLE_RATE): number {
  if (beats <= 0 || tempo <= 0) return 0;
  const seconds = (beats / tempo) * 60;
  return Math.max(0, Math.round(seconds * sampleRate));
}

function migrateClip(clip: WireV1Clip, tempo: number): Clip {
  if (clip.kind === 'audio') {
    const audio: AudioClip = {
      id: clip.id,
      name: clip.name,
      kind: 'audio',
      trackId: clip.trackId,
      startBeat: clip.startBeat,
      lengthBeats: clip.lengthBeats,
      sourcePath: '',
      offsetSamples: 0,
      lengthSamples: beatsToSamples(clip.lengthBeats, tempo),
      gain: 1,
    };
    return audio;
  }
  const midi: MidiClip = {
    id: clip.id,
    name: clip.name,
    kind: 'midi',
    trackId: clip.trackId,
    startBeat: clip.startBeat,
    lengthBeats: clip.lengthBeats,
    notes: clip.notes ?? [],
  };
  return midi;
}

function migrateTrack(track: WireV1Track): Track {
  const type = track.type ?? inferTrackTypeFromName(track.name);
  return {
    id: track.id,
    name: track.name,
    type,
    color: track.color,
    muted: track.muted,
    solo: track.solo,
    volume: track.volume,
    pan: 0,
    instrument: defaultInstrumentForTrackType(type),
    clipIds: [...track.clipIds],
  };
}

export function migrateV1ProjectToV2(v1: WireV1Project): Project {
  const clips: Record<string, Clip> = {};
  for (const [id, wireClip] of Object.entries(v1.clips)) {
    clips[id] = migrateClip(wireClip, v1.tempo);
  }
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    id: v1.id,
    name: v1.name,
    createdAt: v1.createdAt,
    updatedAt: v1.updatedAt,
    tempo: v1.tempo,
    timeSignature: v1.timeSignature,
    tracks: v1.tracks.map(migrateTrack),
    clips,
    session: v1.session ? structuredClone(v1.session) : undefined,
  };
}

export function isWireV1Project(value: unknown): value is WireV1Project {
  if (!value || typeof value !== 'object') return false;
  const record = value as { schemaVersion?: number };
  return record.schemaVersion === LEGACY_PROJECT_SCHEMA_VERSION;
}