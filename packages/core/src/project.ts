import { createId } from './ids.js';
import { createEmptySessionView, ensureSessionRows } from './session.js';
import {
  PROJECT_SCHEMA_VERSION,
  type Clip,
  type MidiNote,
  type Project,
  type ProjectDocument,
  type Track,
} from './types.js';

export function createEmptyProject(name = 'Untitled'): Project {
  const now = new Date().toISOString();
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    id: createId('proj'),
    name,
    createdAt: now,
    updatedAt: now,
    tempo: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    tracks: [],
    clips: {},
    session: createEmptySessionView(),
  };
}

export function touchProject(project: Project): void {
  project.updatedAt = new Date().toISOString();
}

export function findTrack(project: Project, trackId: string): Track | undefined {
  return project.tracks.find((t) => t.id === trackId);
}

export function findClip(project: Project, clipId: string): Clip | undefined {
  return project.clips[clipId];
}

export function getClipsForTrack(project: Project, trackId: string): Clip[] {
  const track = findTrack(project, trackId);
  if (!track) return [];
  return track.clipIds
    .map((id) => project.clips[id])
    .filter((c): c is Clip => c !== undefined)
    .sort((a, b) => a.startBeat - b.startBeat);
}

export function addTrack(project: Project, track: Omit<Track, 'clipIds'> & { clipIds?: string[] }): Track {
  const full: Track = { ...track, clipIds: track.clipIds ?? [] };
  project.tracks.push(full);
  ensureSessionRows(project);
  touchProject(project);
  return full;
}

export function removeTrack(project: Project, trackId: string): void {
  const track = findTrack(project, trackId);
  if (!track) return;
  for (const clipId of [...track.clipIds]) {
    delete project.clips[clipId];
  }
  project.tracks = project.tracks.filter((t) => t.id !== trackId);
  ensureSessionRows(project);
  touchProject(project);
}

export function addClip(project: Project, clip: Clip): Clip {
  const track = findTrack(project, clip.trackId);
  if (!track) throw new Error(`Track not found: ${clip.trackId}`);
  project.clips[clip.id] = clip;
  if (!track.clipIds.includes(clip.id)) {
    track.clipIds.push(clip.id);
  }
  touchProject(project);
  return clip;
}

export function removeClip(project: Project, clipId: string): void {
  const clip = project.clips[clipId];
  if (!clip) return;
  const track = findTrack(project, clip.trackId);
  if (track) {
    track.clipIds = track.clipIds.filter((id) => id !== clipId);
  }
  delete project.clips[clipId];
  touchProject(project);
}

export function writeNotes(project: Project, clipId: string, notes: MidiNote[]): void {
  const clip = findClip(project, clipId);
  if (!clip) throw new Error(`Clip not found: ${clipId}`);
  if (clip.kind !== 'midi') throw new Error('Cannot write MIDI notes to non-MIDI clip');
  clip.notes = notes;
  touchProject(project);
}

export function quantizeMidiNotes(notes: MidiNote[], gridBeats: number): MidiNote[] {
  if (gridBeats <= 0) throw new Error('gridBeats must be positive');
  return notes.map((n) => {
    const startBeat = Math.round(n.startBeat / gridBeats) * gridBeats;
    const durationBeats = Math.max(
      gridBeats,
      Math.round(n.durationBeats / gridBeats) * gridBeats,
    );
    return { ...n, startBeat, durationBeats };
  });
}

export function setTempo(project: Project, tempo: number): void {
  project.tempo = tempo;
  touchProject(project);
}

export function cloneProject(project: Project): Project {
  return structuredClone(project);
}

export function toDocument(project: Project): ProjectDocument {
  return { project };
}

export function serializeProject(project: Project): string {
  return JSON.stringify(toDocument(project), null, 2);
}

export function parseProject(json: string): Project {
  const doc = JSON.parse(json) as ProjectDocument;
  if (!doc.project || doc.project.schemaVersion !== PROJECT_SCHEMA_VERSION) {
    throw new Error(`Unsupported or missing schema version`);
  }
  const project = doc.project;
  ensureSessionRows(project);
  return project;
}

export function validateProjectShape(project: Project): string[] {
  const errors: string[] = [];
  if (project.tempo <= 0) errors.push('tempo must be positive');
  const clipIds = new Set(Object.keys(project.clips));
  for (const track of project.tracks) {
    for (const cid of track.clipIds) {
      if (!clipIds.has(cid)) errors.push(`track ${track.id} references missing clip ${cid}`);
      const clip = project.clips[cid];
      if (clip && clip.trackId !== track.id) {
        errors.push(`clip ${cid} trackId mismatch`);
      }
    }
  }
  return errors;
}