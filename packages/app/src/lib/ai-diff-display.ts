import {
  addedTrackIds,
  isDiffItemGroupedUnderNewTrack,
  trackNoteStats,
  type AiDiff,
  type AiDiffItem,
  type AiDiffTrackItem,
} from '@reeldemo/commands';
import type { Project } from '@reeldemo/core';

export { addedTrackIds, isDiffItemGroupedUnderNewTrack, trackNoteStats };

export function formatAddedTrackLabel(item: AiDiffTrackItem, staged: Project): string {
  if (item.kind !== 'added') {
    const name = item.after?.name ?? item.before?.name ?? 'track';
    return `track ${name}`;
  }
  const name = item.after?.name ?? 'track';
  const { clips, notes } = trackNoteStats(staged, item.trackId);
  return `track ${name} (${clips} clip${clips === 1 ? '' : 's'}, ${notes} note${notes === 1 ? '' : 's'})`;
}

export function visibleDiffEntries(diff: AiDiff): Array<{ item: AiDiffItem; index: number }> {
  const entries: Array<{ item: AiDiffItem; index: number }> = [];
  diff.items.forEach((item, index) => {
    if (isDiffItemGroupedUnderNewTrack(item, diff.items, diff.stagedProject)) return;
    entries.push({ item, index });
  });
  return entries;
}