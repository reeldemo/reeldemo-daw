import type { Command } from '@reeldemo/commands';
import type { Clip, MidiNote } from '@reeldemo/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { USER_ACTOR } from '../lib/userActor.js';

const ROW_H = 16;
const BEAT_W = 44;
const VEL_H = 56;
const MIN_PITCH = 36;
const MAX_PITCH = 84;

export type PianoTool = 'draw' | 'select' | 'erase';

export type DiffNoteHighlight = {
  added: Set<string>;
  changed: Set<string>;
  removed: Set<string>;
};

function pitchLabel(pitch: number): string {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const name = names[pitch % 12];
  const octave = Math.floor(pitch / 12) - 1;
  return `${name}${octave}`;
}

function snapBeat(value: number, grid: number): number {
  return Math.round(value / grid) * grid;
}

function isBlackKey(pitch: number): boolean {
  return [1, 3, 6, 8, 10].includes(pitch % 12);
}

export function PianoRoll({
  clip,
  onDispatch,
  diffHighlights,
}: {
  clip: Clip | null;
  onDispatch: (cmd: Command) => Promise<void>;
  diffHighlights?: DiffNoteHighlight;
}) {
  const [tool, setTool] = useState<PianoTool>('draw');
  const [snapBeats, setSnapBeats] = useState(0.25);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const gridRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<
    | null
    | {
        kind: 'move' | 'resize';
        noteIds: string[];
        originX: number;
        originY: number;
        initial: Map<string, MidiNote>;
        lastDx: number;
        lastDy: number;
      }
  >(null);
  const [dragPreview, setDragPreview] = useState<Map<string, MidiNote>>(new Map());
  const [velDrag, setVelDrag] = useState<{ noteId: string; startY: number; startVel: number } | null>(
    null,
  );

  const rows = MAX_PITCH - MIN_PITCH + 1;
  const endBeat = useMemo(() => {
    if (!clip) return 8;
    const noteEnds =
      clip.kind === 'midi' ? clip.notes.map((n) => n.startBeat + n.durationBeats) : [];
    return Math.max(clip.lengthBeats, 8, ...noteEnds);
  }, [clip]);

  const gridWidth = endBeat * BEAT_W;

  const notes = clip?.kind === 'midi' ? clip.notes : [];

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const toggleSelect = useCallback((id: string, extend: boolean) => {
    setSelected((prev) => {
      const next = extend ? new Set(prev) : new Set<string>();
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const dispatchAdd = useCallback(
    async (pitch: number, startBeat: number) => {
      if (!clip) return;
      const snappedStart = snapBeat(startBeat, snapBeats);
      const durationBeats = Math.max(snapBeats, 1);
      await onDispatch({
        type: 'add_note',
        actor: USER_ACTOR,
        payload: {
          clipId: clip.id,
          note: {
            pitch,
            startBeat: snappedStart,
            durationBeats,
            velocity: 100,
          },
        },
      });
    },
    [clip, onDispatch, snapBeats],
  );

  const dispatchDelete = useCallback(
    async (noteIds: string[]) => {
      if (!clip || noteIds.length === 0) return;
      await onDispatch({
        type: 'delete_notes',
        actor: USER_ACTOR,
        payload: { clipId: clip.id, noteIds },
      });
      setSelected((prev) => {
        const next = new Set(prev);
        for (const id of noteIds) next.delete(id);
        return next;
      });
    },
    [clip, onDispatch],
  );

  const dispatchUpdates = useCallback(
    async (updates: { id: string; pitch?: number; startBeat?: number; durationBeats?: number }[]) => {
      if (!clip || updates.length === 0) return;
      await onDispatch({
        type: 'update_notes',
        actor: USER_ACTOR,
        payload: { clipId: clip.id, updates },
      });
    },
    [clip, onDispatch],
  );

  const dispatchVelocity = useCallback(
    async (updates: { id: string; velocity: number }[]) => {
      if (!clip || updates.length === 0) return;
      await onDispatch({
        type: 'update_notes',
        actor: USER_ACTOR,
        payload: { clipId: clip.id, updates },
      });
    },
    [clip, onDispatch],
  );

  const gridCoords = useCallback((clientX: number, clientY: number) => {
    const el = gridRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const beat = x / BEAT_W;
    const pitch = MAX_PITCH - Math.floor(y / ROW_H);
    return { beat, pitch: Math.min(MAX_PITCH, Math.max(MIN_PITCH, pitch)) };
  }, []);

  const onGridPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!clip || e.button !== 0) return;
      const coords = gridCoords(e.clientX, e.clientY);
      if (!coords) return;
      const hit = notes.find(
        (n) =>
          coords.pitch === n.pitch &&
          coords.beat >= n.startBeat &&
          coords.beat <= n.startBeat + n.durationBeats,
      );

      if (tool === 'erase' && hit) {
        void dispatchDelete([hit.id]);
        return;
      }

      if (tool === 'draw') {
        if (hit) {
          toggleSelect(hit.id, e.shiftKey);
        } else {
          void dispatchAdd(coords.pitch, coords.beat);
        }
        return;
      }

      if (hit) {
        const ids = e.shiftKey || selected.has(hit.id) ? new Set(selected) : new Set<string>();
        ids.add(hit.id);
        setSelected(ids);
        const initial = new Map<string, MidiNote>();
        for (const n of notes) {
          if (ids.has(n.id)) initial.set(n.id, { ...n });
        }
        const resizeZone =
          hit &&
          coords.beat >= hit.startBeat + hit.durationBeats - snapBeats * 0.5;
        setDrag({
          kind: resizeZone ? 'resize' : 'move',
          noteIds: [...ids],
          originX: e.clientX,
          originY: e.clientY,
          initial,
          lastDx: 0,
          lastDy: 0,
        });
        setDragPreview(new Map(initial));
        e.currentTarget.setPointerCapture(e.pointerId);
      } else if (!e.shiftKey) {
        clearSelection();
      }
    },
    [
      clip,
      clearSelection,
      dispatchAdd,
      dispatchDelete,
      gridCoords,
      notes,
      selected,
      snapBeats,
      toggleSelect,
      tool,
    ],
  );

  const onGridPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.originX;
      const dy = e.clientY - drag.originY;
      const beatDelta = snapBeat(dx / BEAT_W, snapBeats);
      const pitchDelta = -Math.round(dy / ROW_H);

      const preview = new Map<string, MidiNote>();
      for (const id of drag.noteIds) {
        const base = drag.initial.get(id);
        if (!base) continue;
        if (drag.kind === 'move') {
          preview.set(id, {
            ...base,
            pitch: Math.min(MAX_PITCH, Math.max(MIN_PITCH, base.pitch + pitchDelta)),
            startBeat: Math.max(0, snapBeat(base.startBeat + beatDelta, snapBeats)),
          });
        } else {
          const newDur = Math.max(snapBeats, snapBeat(base.durationBeats + beatDelta, snapBeats));
          preview.set(id, { ...base, durationBeats: newDur });
        }
      }
      setDragPreview(preview);
    },
    [drag, snapBeats],
  );

  const onGridPointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (drag) {
        const updates: { id: string; pitch?: number; startBeat?: number; durationBeats?: number }[] =
          [];
        for (const [id, note] of dragPreview) {
          const base = drag.initial.get(id);
          if (!base) continue;
          if (
            note.pitch !== base.pitch ||
            note.startBeat !== base.startBeat ||
            note.durationBeats !== base.durationBeats
          ) {
            updates.push({
              id,
              pitch: note.pitch,
              startBeat: note.startBeat,
              durationBeats: note.durationBeats,
            });
          }
        }
        if (updates.length) void dispatchUpdates(updates);
        setDrag(null);
        setDragPreview(new Map());
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    },
    [dispatchUpdates, drag, dragPreview],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!clip) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selected.size) {
          e.preventDefault();
          void dispatchDelete([...selected]);
        }
      }
      if (e.key === 'Escape') {
        clearSelection();
      }
      if ((e.key === 'd' || e.key === 'D') && !e.metaKey && !e.ctrlKey) {
        setTool('draw');
      }
      if ((e.key === 'v' || e.key === 'V') && !e.metaKey && !e.ctrlKey) {
        setTool('select');
      }
      if ((e.key === 'e' || e.key === 'E') && !e.metaKey && !e.ctrlKey) {
        setTool('erase');
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (!selected.size) return;
        e.preventDefault();
        const delta = (e.key === 'ArrowLeft' ? -1 : 1) * snapBeats;
        void dispatchUpdates(
          [...selected].map((id) => {
            const note = notes.find((n) => n.id === id);
            return { id, startBeat: Math.max(0, (note?.startBeat ?? 0) + delta) };
          }),
        );
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        if (!selected.size) return;
        e.preventDefault();
        const delta = e.key === 'ArrowUp' ? 1 : -1;
        void dispatchUpdates(
          [...selected].map((id) => {
            const note = notes.find((n) => n.id === id);
            const pitch = note?.pitch ?? 60;
            return { id, pitch: Math.min(MAX_PITCH, Math.max(MIN_PITCH, pitch + delta)) };
          }),
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clearSelection, clip, dispatchDelete, dispatchUpdates, notes, selected, snapBeats]);

  if (!clip) {
    return (
      <div className="piano-roll piano-roll--empty">
        <p className="muted">Open a clip from the timeline to edit notes.</p>
      </div>
    );
  }

  const pitchRows = [];
  for (let p = MAX_PITCH; p >= MIN_PITCH; p -= 1) {
    pitchRows.push(p);
  }

  return (
    <div className="piano-roll">
      <header className="piano-roll__header">
        <RollTitle clipName={clip.name} />
        <div className="piano-roll__toolbar">
          <ToolButton active={tool === 'draw'} label="Draw (D)" onClick={() => setTool('draw')} />
          <ToolButton active={tool === 'select'} label="Select (V)" onClick={() => setTool('select')} />
          <ToolButton active={tool === 'erase'} label="Erase (E)" onClick={() => setTool('erase')} />
          <label className="piano-roll__snap">
            Grid
            <select
              value={snapBeats}
              onChange={(e) => setSnapBeats(Number(e.target.value))}
              aria-label="Snap grid"
            >
              <option value={1}>1/4</option>
              <option value={0.5}>1/8</option>
              <option value={0.25}>1/16</option>
              <option value={0.125}>1/32</option>
            </select>
          </label>
          <button
            type="button"
            className="btn btn--ghost"
            aria-label="Quantize notes to grid"
            onClick={() =>
              void onDispatch({
                type: 'quantize_clip',
                actor: USER_ACTOR,
                payload: { clipId: clip.id, gridBeats: snapBeats },
              })
            }
          >
            Quantize
          </button>
        </div>
      </header>

      <div className="piano-roll__body">
        <div className="piano-roll__keys" style={{ height: rows * ROW_H }}>
          {pitchRows.map((pitch) => (
            <div
              key={pitch}
              className={`piano-roll__key ${isBlackKey(pitch) ? 'piano-roll__key--black' : ''} ${pitch % 12 === 0 ? 'piano-roll__key--c' : ''}`}
              style={{ height: ROW_H }}
            >
              {pitch % 12 === 0 ? <span>{pitchLabel(pitch)}</span> : null}
            </div>
          ))}
        </div>

        <div className="piano-roll__scroll">
          <div
            ref={gridRef}
            className="piano-roll__grid"
            tabIndex={0}
            style={{ width: gridWidth, height: rows * ROW_H }}
            onPointerDown={onGridPointerDown}
            onPointerMove={onGridPointerMove}
            onPointerUp={onGridPointerUp}
            role="application"
            aria-label={`Piano roll for ${clip.name}`}
          >
            {Array.from({ length: Math.ceil(endBeat) + 1 }).map((_, bar) => (
              <div
                key={bar}
                className="piano-roll__bar-line"
                style={{ left: bar * BEAT_W }}
              />
            ))}
            {(dragPreview.size > 0
              ? notes.map((n) => dragPreview.get(n.id) ?? n)
              : notes
            ).map((note) => {
              const isSel = selected.has(note.id);
              let diffClass = '';
              if (diffHighlights?.added.has(note.id)) diffClass = 'piano-roll__note--diff-add';
              else if (diffHighlights?.changed.has(note.id)) diffClass = 'piano-roll__note--diff-change';
              else if (diffHighlights?.removed.has(note.id)) diffClass = 'piano-roll__note--diff-remove';
              return (
                <div
                  key={note.id}
                  className={`piano-roll__note ${isSel ? 'piano-roll__note--selected' : ''} ${diffClass}`}
                  style={{
                    left: note.startBeat * BEAT_W,
                    width: Math.max(4, note.durationBeats * BEAT_W - 2),
                    bottom: (note.pitch - MIN_PITCH) * ROW_H + 1,
                  }}
                  title={`${pitchLabel(note.pitch)} vel ${note.velocity}`}
                />
              );
            })}
          </div>

          <VelocityLane
            notes={notes}
            selected={selected}
            endBeat={endBeat}
            onVelocity={dispatchVelocity}
            velDrag={velDrag}
            setVelDrag={setVelDrag}
          />
        </div>
      </div>
    </div>
  );
}

function RollTitle({ clipName }: { clipName: string }) {
  return (
    <div>
      <strong>{clipName}</strong>
      <span className="muted"> · Piano roll</span>
    </div>
  );
}

function ToolButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`btn btn--ghost ${active ? 'btn--primary' : ''}`}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function VelocityLane({
  notes,
  selected,
  endBeat,
  onVelocity,
  velDrag,
  setVelDrag,
}: {
  notes: MidiNote[];
  selected: Set<string>;
  endBeat: number;
  onVelocity: (updates: { id: string; velocity: number }[]) => Promise<void>;
  velDrag: { noteId: string; startY: number; startVel: number } | null;
  setVelDrag: (v: typeof velDrag) => void;
}) {
  const width = endBeat * BEAT_W;
  const show = notes.length > 0 ? notes : [];

  return (
    <div className="piano-roll__velocity" style={{ width }} aria-label="Velocity lane">
      <span className="piano-roll__velocity-label">Velocity</span>
      <VelocityGrid
        notes={show}
        selected={selected}
        width={width}
        height={VEL_H}
        onVelocity={onVelocity}
        velDrag={velDrag}
        setVelDrag={setVelDrag}
      />
    </div>
  );
}

function VelocityGrid({
  notes,
  selected,
  width,
  height,
  onVelocity,
  velDrag,
  setVelDrag,
}: {
  notes: MidiNote[];
  selected: Set<string>;
  width: number;
  height: number;
  onVelocity: (updates: { id: string; velocity: number }[]) => Promise<void>;
  velDrag: { noteId: string; startY: number; startVel: number } | null;
  setVelDrag: (v: { noteId: string; startY: number; startVel: number } | null) => void;
}) {
  const beatW = BEAT_W;
  return (
    <div className="piano-roll__velocity-grid" style={{ width, height }}>
      {notes.map((note) => {
        const h = (note.velocity / 127) * (height - 8);
        const active = selected.has(note.id);
        return (
          <div
            key={note.id}
            className={`piano-roll__vel-bar ${active ? 'piano-roll__vel-bar--selected' : ''}`}
            style={{
              left: note.startBeat * beatW,
              width: Math.max(4, note.durationBeats * beatW - 2),
              height: h,
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              setVelDrag({ noteId: note.id, startY: e.clientY, startVel: note.velocity });
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!velDrag || velDrag.noteId !== note.id) return;
              const dy = velDrag.startY - e.clientY;
              const next = Math.min(127, Math.max(1, Math.round(velDrag.startVel + dy)));
              void onVelocity([{ id: note.id, velocity: next }]);
            }}
            onPointerUp={(e) => {
              if (velDrag?.noteId === note.id) {
                const dy = velDrag.startY - e.clientY;
                const next = Math.min(127, Math.max(1, Math.round(velDrag.startVel + dy)));
                void onVelocity([{ id: note.id, velocity: next }]);
              }
              setVelDrag(null);
              (e.target as HTMLElement).releasePointerCapture(e.pointerId);
            }}
          />
        );
      })}
    </div>
  );
}