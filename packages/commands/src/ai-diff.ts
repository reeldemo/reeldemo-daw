import { cloneProject, type Clip, type MidiNote, type Project, type Track } from '@reeldemo/core';

export type AiDiffChangeKind = 'added' | 'changed' | 'removed';

export interface AiDiffTrackItem {
  entity: 'track';
  kind: AiDiffChangeKind;
  trackId: string;
  before?: Track;
  after?: Track;
}

export interface AiDiffClipItem {
  entity: 'clip';
  kind: AiDiffChangeKind;
  clipId: string;
  before?: Clip;
  after?: Clip;
}

export interface AiDiffNoteItem {
  entity: 'note';
  kind: AiDiffChangeKind;
  clipId: string;
  noteId: string;
  before?: MidiNote;
  after?: MidiNote;
}

export type AiDiffItem = AiDiffTrackItem | AiDiffClipItem | AiDiffNoteItem;

export interface AiDiff {
  id: string;
  createdAt: string;
  label: string;
  baseProject: Project;
  stagedProject: Project;
  items: AiDiffItem[];
}

let diffSeq = 0;

function trackMap(tracks: Track[]): Map<string, Track> {
  return new Map(tracks.map((t) => [t.id, t]));
}

function noteKey(n: MidiNote): string {
  return n.id;
}

export function computeAiDiff(
  base: Project,
  staged: Project,
  label = 'AI proposal',
): AiDiff {
  const items: AiDiffItem[] = [];
  const baseTracks = trackMap(base.tracks);
  const stagedTracks = trackMap(staged.tracks);

  for (const [id, after] of stagedTracks) {
    const before = baseTracks.get(id);
    if (!before) {
      items.push({ entity: 'track', kind: 'added', trackId: id, after });
    } else if (JSON.stringify(before) !== JSON.stringify(after)) {
      items.push({ entity: 'track', kind: 'changed', trackId: id, before, after });
    }
  }
  for (const [id, before] of baseTracks) {
    if (!stagedTracks.has(id)) {
      items.push({ entity: 'track', kind: 'removed', trackId: id, before });
    }
  }

  const clipIds = new Set([...Object.keys(base.clips), ...Object.keys(staged.clips)]);
  for (const clipId of clipIds) {
    const before = base.clips[clipId];
    const after = staged.clips[clipId];
    if (after && !before) {
      items.push({ entity: 'clip', kind: 'added', clipId, after });
    } else if (before && !after) {
      items.push({ entity: 'clip', kind: 'removed', clipId, before });
    } else if (before && after && JSON.stringify(before) !== JSON.stringify(after)) {
      const clipChanged =
        before.name !== after.name ||
        before.startBeat !== after.startBeat ||
        before.lengthBeats !== after.lengthBeats ||
        before.trackId !== after.trackId;
      if (clipChanged) {
        items.push({ entity: 'clip', kind: 'changed', clipId, before, after });
      }
      const baseNotes = new Map(before.notes.map((n) => [noteKey(n), n]));
      const stagedNotes = new Map(after.notes.map((n) => [noteKey(n), n]));
      for (const [nid, na] of stagedNotes) {
        const nb = baseNotes.get(nid);
        if (!nb) {
          items.push({
            entity: 'note',
            kind: 'added',
            clipId,
            noteId: nid,
            after: na,
          });
        } else if (JSON.stringify(nb) !== JSON.stringify(na)) {
          items.push({
            entity: 'note',
            kind: 'changed',
            clipId,
            noteId: nid,
            before: nb,
            after: na,
          });
        }
      }
      for (const [nid, nb] of baseNotes) {
        if (!stagedNotes.has(nid)) {
          items.push({
            entity: 'note',
            kind: 'removed',
            clipId,
            noteId: nid,
            before: nb,
          });
        }
      }
    }
  }

  diffSeq += 1;
  return {
    id: `aidiff_${diffSeq}`,
    createdAt: new Date().toISOString(),
    label,
    baseProject: cloneProject(base),
    stagedProject: cloneProject(staged),
    items,
  };
}

export function acceptAiDiff(diff: AiDiff): Project {
  return cloneProject(diff.stagedProject);
}

export function rejectAiDiff(diff: AiDiff): Project {
  return cloneProject(diff.baseProject);
}