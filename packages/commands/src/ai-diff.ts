import {
  addClip,
  addTrack,
  cloneProject,
  removeClip,
  removeTrack,
  isMidiClip,
  writeNotes,
  type Clip,
  type MidiNote,
  type Project,
  type Track,
} from '@reeldemo/core';
import type { ImportReport } from '@reeldemo/interop-core';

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
  /** Present when the diff was produced by a file import. */
  importReport?: ImportReport;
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
      if (!isMidiClip(before) || !isMidiClip(after)) continue;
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

export function mergeDiffItem(project: Project, item: AiDiffItem): void {
  switch (item.entity) {
    case 'track': {
      if (item.kind === 'added' && item.after) {
        addTrack(project, item.after);
      } else if (item.kind === 'removed' && item.trackId) {
        removeTrack(project, item.trackId);
      } else if (item.kind === 'changed' && item.after) {
        const idx = project.tracks.findIndex((t) => t.id === item.trackId);
        if (idx >= 0) {
          project.tracks[idx] = { ...item.after };
        }
      }
      break;
    }
    case 'clip': {
      if (item.kind === 'added' && item.after) {
        addClip(project, item.after);
      } else if (item.kind === 'removed') {
        removeClip(project, item.clipId);
      } else if (item.kind === 'changed' && item.after) {
        const existing = project.clips[item.clipId];
        if (existing) {
          if (isMidiClip(existing) && isMidiClip(item.after)) {
            project.clips[item.clipId] = { ...existing, ...item.after, notes: item.after.notes };
          } else {
            project.clips[item.clipId] = { ...existing, ...item.after };
          }
        }
      }
      break;
    }
    case 'note': {
      const clip = project.clips[item.clipId];
      if (!clip || !isMidiClip(clip)) return;
      let notes = [...clip.notes];
      if (item.kind === 'added' && item.after) {
        notes.push(item.after);
      } else if (item.kind === 'removed') {
        notes = notes.filter((n) => n.id !== item.noteId);
      } else if (item.kind === 'changed' && item.after) {
        notes = notes.map((n) => (n.id === item.noteId ? { ...n, ...item.after } : n));
      }
      writeNotes(project, item.clipId, notes);
      break;
    }
  }
}

export function applyDiffItemsToProject(project: Project, diff: AiDiff, indices: number[]): Project {
  const next = cloneProject(project);
  const sorted = [...indices].sort((a, b) => a - b);
  for (const index of sorted) {
    const item = diff.items[index];
    if (item) mergeDiffItem(next, item);
  }
  return next;
}

export function aiDiffWithoutItems(diff: AiDiff, removedIndices: number[]): AiDiff | null {
  const drop = new Set(removedIndices);
  const items = diff.items.filter((_, i) => !drop.has(i));
  if (items.length === 0) return null;
  return { ...diff, items };
}

export interface PendingClipOverlay {
  clip: Clip;
  kind: AiDiffChangeKind;
}

export function pendingClipOverlays(diff: AiDiff): PendingClipOverlay[] {
  const out: PendingClipOverlay[] = [];
  for (const item of diff.items) {
    if (item.entity !== 'clip') continue;
    if (item.kind === 'added' && item.after) {
      out.push({ clip: item.after, kind: 'added' });
    } else if (item.kind === 'changed' && item.after) {
      out.push({ clip: item.after, kind: 'changed' });
    } else if (item.kind === 'removed' && item.before) {
      out.push({ clip: item.before, kind: 'removed' });
    }
  }
  return out;
}

/** Build a project snapshot suitable for audible AI Diff preview. */
export function buildAiDiffAudibleProject(diff: AiDiff, includeExisting: boolean): Project {
  if (!includeExisting) {
    const next = cloneProject(diff.baseProject);
    next.clips = {};
    next.tracks = [...diff.stagedProject.tracks];
    for (const item of diff.items) {
      if (item.entity === 'clip' && item.kind !== 'removed' && item.after) {
        addClip(next, item.after);
      }
    }
    return next;
  }
  const next = cloneProject(diff.baseProject);
  for (const item of diff.items) {
    if (item.entity === 'clip') {
      if (item.kind === 'added' && item.after) {
        addClip(next, item.after);
      } else if (item.kind === 'changed' && item.after) {
        const existing = next.clips[item.clipId];
        if (existing) {
          if (isMidiClip(item.after) && isMidiClip(existing)) {
            next.clips[item.clipId] = {
              ...item.after,
              notes: [...item.after.notes],
            };
          } else {
            next.clips[item.clipId] = item.after;
          }
        } else {
          addClip(next, item.after);
        }
      } else if (item.kind === 'removed') {
        removeClip(next, item.clipId);
      }
    }
  }
  return next;
}