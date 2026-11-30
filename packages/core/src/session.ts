import { createId } from './ids.js';
import type { Project, SessionSlot, SessionTrackRow, SessionView } from './types.js';

export const SESSION_SLOT_COUNT = 8;

export function createEmptySessionView(): SessionView {
  return {
    quantizeBeats: 1,
    rows: [],
    globalQuantize: true,
  };
}

export function getSession(project: Project): SessionView {
  ensureSessionRows(project);
  return project.session!;
}

export function ensureSessionRows(project: Project): void {
  if (!project.session) {
    project.session = createEmptySessionView();
  }
  const existing = new Map(project.session.rows.map((r) => [r.trackId, r]));
  const rows: SessionTrackRow[] = [];
  for (const track of project.tracks) {
    const prev = existing.get(track.id);
    if (prev) {
      rows.push(syncSlotCount(prev));
    } else {
      rows.push({
        trackId: track.id,
        slots: emptySlots(),
      });
    }
  }
  project.session.rows = rows;
}

function emptySlots(): SessionSlot[] {
  return Array.from({ length: SESSION_SLOT_COUNT }, (_, slotIndex) => ({
    slotIndex,
    clipId: null,
    launchState: 'empty' as const,
  }));
}

function syncSlotCount(row: SessionTrackRow): SessionTrackRow {
  const slots = [...row.slots];
  while (slots.length < SESSION_SLOT_COUNT) {
    slots.push({
      slotIndex: slots.length,
      clipId: null,
      launchState: 'empty',
    });
  }
  return { ...row, slots: slots.slice(0, SESSION_SLOT_COUNT) };
}

export function findSessionRow(project: Project, trackId: string): SessionTrackRow | undefined {
  ensureSessionRows(project);
  return project.session!.rows.find((r) => r.trackId === trackId);
}

export function assignSessionSlot(
  project: Project,
  trackId: string,
  slotIndex: number,
  clipId: string | null,
): void {
  ensureSessionRows(project);
  const row = findSessionRow(project, trackId);
  if (!row) throw new Error(`Session row not found for track ${trackId}`);
  if (slotIndex < 0 || slotIndex >= row.slots.length) {
    throw new Error(`Invalid slot index ${slotIndex}`);
  }
  row.slots[slotIndex] = {
    ...row.slots[slotIndex],
    clipId,
    launchState: clipId ? 'empty' : 'empty',
  };
  project.updatedAt = new Date().toISOString();
}

export function setSlotLaunchState(
  project: Project,
  trackId: string,
  slotIndex: number,
  launchState: SessionSlot['launchState'],
): void {
  const row = findSessionRow(project, trackId);
  if (!row) return;
  const slot = row.slots[slotIndex];
  if (!slot) return;
  slot.launchState = launchState;
  project.updatedAt = new Date().toISOString();
}

export function stopAllSessionSlots(project: Project): void {
  ensureSessionRows(project);
  for (const row of project.session!.rows) {
    for (const slot of row.slots) {
      if (slot.launchState === 'playing' || slot.launchState === 'queued') {
        slot.launchState = slot.clipId ? 'empty' : 'empty';
      }
    }
  }
  project.updatedAt = new Date().toISOString();
}

export function createSessionClipId(): string {
  return createId('clp');
}