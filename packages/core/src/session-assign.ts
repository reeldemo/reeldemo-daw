import { assignSessionSlot, ensureSessionRows, findSessionRow } from './session.js';
import type { Project } from './types.js';

export function findFirstFreeSlotIndex(project: Project, trackId: string): number | null {
  ensureSessionRows(project);
  const row = findSessionRow(project, trackId);
  if (!row) return null;
  const idx = row.slots.findIndex((s) => !s.clipId);
  return idx >= 0 ? idx : null;
}

/** Assign arrangement clips to the first empty slot on each clip's track. */
export function assignClipsToFirstFreeSlots(project: Project, clipIds: string[]): void {
  for (const clipId of clipIds) {
    const clip = project.clips[clipId];
    if (!clip) continue;
    const slotIndex = findFirstFreeSlotIndex(project, clip.trackId);
    if (slotIndex === null) continue;
    assignSessionSlot(project, clip.trackId, slotIndex, clipId);
  }
}

export function findFirstFreeSceneIndex(project: Project): number | null {
  ensureSessionRows(project);
  const rowCount = project.session?.rows.length ?? 0;
  if (rowCount === 0) return null;
  const slotCount = project.session!.rows[0]!.slots.length;
  for (let scene = 0; scene < slotCount; scene++) {
    const anyFree = project.session!.rows.some((row) => !row.slots[scene]?.clipId);
    if (anyFree) return scene;
  }
  return null;
}

/**
 * Place new clips into the first scene row that has at least one empty cell
 * (same slot index on every track, like an Ableton scene).
 */
export function assignClipsToFirstFreeScene(project: Project, clipIds: string[]): void {
  const scene = findFirstFreeSceneIndex(project);
  if (scene === null) {
    assignClipsToFirstFreeSlots(project, clipIds);
    return;
  }
  for (const clipId of clipIds) {
    const clip = project.clips[clipId];
    if (!clip) continue;
    const row = findSessionRow(project, clip.trackId);
    if (!row) continue;
    const slot = row.slots[scene];
    if (!slot || slot.clipId) {
      const fallback = findFirstFreeSlotIndex(project, clip.trackId);
      if (fallback !== null) assignSessionSlot(project, clip.trackId, fallback, clipId);
      continue;
    }
    assignSessionSlot(project, clip.trackId, scene, clipId);
  }
}