import type { AiDiff, AiDiffItem, AiDiffTrackItem } from '@reeldemo/commands';
import type { Project } from '@reeldemo/core';
import { isMidiClip } from '@reeldemo/core';

export function addedTrackIds(items: AiDiffItem[]): Set<string> {
  const ids: string[] = [];
  for (const item of items) {
    if (item.entity === 'track' && item.kind === 'added') ids.push(item.trackId);
  }
  return new Set(ids);
}

export function trackNoteStats(staged: Project, trackId: string): { clips: number; notes: number } {
  const clips = Object.values(staged.clips).filter((c) => c.trackId === trackId);
  const notes = clips.reduce((n, c) => (isMidiClip(c) ? n + c.notes.length : n), 0);
  return { clips: clips.length, notes };
}

export function formatAddedTrackLabel(item: AiDiffTrackItem, staged: Project): string {
  if (item.kind !== 'added') {
    return `track ${item.trackId}`;
  }
  const name = item.after?.name ?? item.trackId;
  const { clips, notes } = trackNoteStats(staged, item.trackId);
  return `track ${name} (${clips} clip${clips === 1 ? '' : 's'}, ${notes} note${notes === 1 ? '' : 's'})`;
}

export function isDiffItemGroupedUnderNewTrack(
  item: AiDiffItem,
  items: AiDiffItem[],
  staged: Project,
): boolean {
  if (item.kind !== 'added' || (item.entity !== 'clip' && item.entity !== 'note')) return false;
  const newTracks = addedTrackIds(items);
  if (item.entity === 'clip' && item.after) {
    return newTracks.has(item.after.trackId);
  }
  if (item.entity === 'note') {
    const clip = staged.clips[item.clipId];
    return clip ? newTracks.has(clip.trackId) : false;
  }
  return false;
}

export function visibleDiffEntries(diff: AiDiff): Array<{ item: AiDiffItem; index: number }> {
  const entries: Array<{ item: AiDiffItem; index: number }> = [];
  diff.items.forEach((item, index) => {
    if (isDiffItemGroupedUnderNewTrack(item, diff.items, diff.stagedProject)) return;
    entries.push({ item, index });
  });
  return entries;
}