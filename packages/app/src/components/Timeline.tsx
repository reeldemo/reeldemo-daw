import { pendingClipOverlays, type AiDiff } from '@reeldemo/commands';
import type { Command } from '@reeldemo/commands';
import type { Project } from '@reeldemo/core';
import {
  findFirstFreeSlotIndex,
  getClipsForTrack,
  isAudioClip,
  SESSION_SLOT_COUNT,
} from '@reeldemo/core';
import { useCallback, useState } from 'react';

import { playheadLeftPx, TIMELINE_PX_PER_BEAT } from '../lib/timeline-layout.js';
import { USER_ACTOR } from '../lib/userActor.js';
import { ClipWaveform } from './ClipWaveform.js';

const PX_PER_BEAT = TIMELINE_PX_PER_BEAT;
const LANE = 52;
const CLIP_MIME = 'application/x-reeldemo-clip-id';

export function Timeline({
  project,
  pendingAiDiff,
  selectedClipId,
  onSelectClip,
  onDispatch,
  onMidiFileDrop,
  onImportFiles,
  playheadBeat,
}: {
  project: Project;
  pendingAiDiff: AiDiff | null;
  selectedClipId: string | null;
  onSelectClip: (clipId: string) => void;
  onDispatch: (cmd: Command) => Promise<void>;
  onMidiFileDrop?: (file: File) => void;
  onImportFiles?: (files: FileList) => void;
  /** Transport playhead in beats (shown only while playing). */
  playheadBeat?: number | null;
}) {
  const [fileDragOver, setFileDragOver] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    clipId: string;
    x: number;
    y: number;
  } | null>(null);

  const totalBeats = Math.max(
    16,
    ...Object.values(project.clips).map((c) => c.startBeat + c.lengthBeats),
    ...(pendingAiDiff
      ? Object.values(pendingAiDiff.stagedProject.clips).map((c) => c.startBeat + c.lengthBeats)
      : []),
  );
  const width = totalBeats * PX_PER_BEAT;
  const ghostOverlays = pendingAiDiff ? pendingClipOverlays(pendingAiDiff) : [];

  const assignToSlot = useCallback(
    async (clipId: string, slotIndex: number) => {
      const clip = project.clips[clipId];
      if (!clip) return;
      await onDispatch({
        type: 'set_session_slot',
        actor: USER_ACTOR,
        payload: { trackId: clip.trackId, slotIndex, clipId },
      });
      setContextMenu(null);
    },
    [onDispatch, project.clips],
  );

  const assignToFirstFree = useCallback(
    async (clipId: string) => {
      const clip = project.clips[clipId];
      if (!clip) return;
      const slotIndex = findFirstFreeSlotIndex(project, clip.trackId);
      if (slotIndex === null) return;
      await assignToSlot(clipId, slotIndex);
    },
    [assignToSlot, project],
  );

  return (
    <div
      className={`timeline${fileDragOver ? ' timeline--file-drop' : ''}`}
      aria-label="Arrangement timeline"
      onDragOver={(e) => {
        if (!onImportFiles) return;
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setFileDragOver(true);
        }
      }}
      onDragLeave={() => setFileDragOver(false)}
      onDrop={(e) => {
        setFileDragOver(false);
        if (!onImportFiles || !e.dataTransfer.files.length) return;
        if (e.dataTransfer.types.includes(CLIP_MIME)) return;
        e.preventDefault();
        onImportFiles(e.dataTransfer.files);
      }}
    >
      <div className="timeline__sections muted">
        <span>Intro</span>
        <span>Build</span>
        <span>Drop</span>
        <span>Outro</span>
      </div>
      {pendingAiDiff ? (
        <div className="timeline__diff-banner" role="status">
          Pending AI clips shown as striped ghosts — preview audio from the AI Diff panel before
          Accept.
        </div>
      ) : null}
      <div
        className="timeline__scroll"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={(e) => {
          if (!onMidiFileDrop) return;
          e.preventDefault();
          const file = [...(e.dataTransfer.files ?? [])].find((f) =>
            /\.midi?$/i.test(f.name),
          );
          if (file) onMidiFileDrop(file);
        }}
      >
        <div className="timeline__grid" style={{ width }}>
          {playheadBeat != null ? (
            <div
              className="timeline__playhead"
              style={{ left: playheadLeftPx(playheadBeat) }}
              aria-hidden
            />
          ) : null}
          <div className="timeline__markers-row" style={{ width }} aria-label="Markers">
            {project.markers.map((marker) => (
              <div
                key={marker.id}
                className="timeline__marker"
                style={{
                  left: marker.positionBeat * PX_PER_BEAT,
                  borderColor: marker.color ?? 'var(--accent)',
                }}
                title={marker.name}
              >
                <span className="timeline__marker-flag" />
                <span className="timeline__marker-name">{marker.name}</span>
              </div>
            ))}
          </div>
          {project.tracks.map((track) => (
            <div className="timeline__track" key={track.id} style={{ height: LANE }}>
              <div className="timeline__track-header">
                <strong>{track.name}</strong>
                {track.name.match(/drum|bass/i) ? (
                  <span className="badge badge--ai">AI</span>
                ) : null}
              </div>
              <div className="timeline__clips">
                {getClipsForTrack(project, track.id).map((clip) => {
                  const marker = diffMarkerForClip(pendingAiDiff, clip.id, track.id);
                  return (
                    <button
                      type="button"
                      key={clip.id}
                      draggable
                      className={`timeline__clip ${isAudioClip(clip) ? 'timeline__clip--audio' : ''} ${selectedClipId === clip.id ? 'timeline__clip--sel' : ''}`}
                      style={{
                        left: clip.startBeat * PX_PER_BEAT,
                        width: clip.lengthBeats * PX_PER_BEAT - 4,
                      }}
                      onClick={() => onSelectClip(clip.id)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(CLIP_MIME, clip.id);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ clipId: clip.id, x: e.clientX, y: e.clientY });
                      }}
                    >
                      {marker ? (
                        <span className={`diff-marker diff-marker--${marker}`}>{marker}</span>
                      ) : null}
                      {isAudioClip(clip) && clip.waveformPeaks?.length ? (
                        <ClipWaveform peaks={clip.waveformPeaks} />
                      ) : null}
                      <span className="timeline__clip-label">
                        {isAudioClip(clip) ? '♪ ' : ''}
                        {clip.name}
                      </span>
                    </button>
                  );
                })}
                {ghostOverlays
                  .filter((g) => g.clip.trackId === track.id && g.kind !== 'removed')
                  .filter((g) => g.kind === 'added' || !project.clips[g.clip.id])
                  .map((g) => (
                    <div
                      key={`ghost-${g.clip.id}`}
                      className={`timeline__clip timeline__clip--ghost timeline__clip--ghost-${g.kind}`}
                      style={{
                        left: g.clip.startBeat * PX_PER_BEAT,
                        width: g.clip.lengthBeats * PX_PER_BEAT - 4,
                      }}
                      aria-hidden
                    >
                      <span className="timeline__clip-label">{g.clip.name}</span>
                    </div>
                  ))}
                {ghostOverlays
                  .filter(
                    (g) =>
                      g.clip.trackId === track.id &&
                      g.kind === 'changed' &&
                      project.clips[g.clip.id],
                  )
                  .map((g) => (
                    <div
                      key={`ghost-chg-${g.clip.id}`}
                      className="timeline__clip timeline__clip--ghost timeline__clip--ghost-changed"
                      style={{
                        left: g.clip.startBeat * PX_PER_BEAT,
                        width: g.clip.lengthBeats * PX_PER_BEAT - 4,
                      }}
                      aria-hidden
                    >
                      <span className="timeline__clip-label">{g.clip.name}</span>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {contextMenu ? (
        <TimelineClipMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          onAddFirstFree={() => void assignToFirstFree(contextMenu.clipId)}
          onAddSlot={(slot) => void assignToSlot(contextMenu.clipId, slot)}
        />
      ) : null}
    </div>
  );
}

function TimelineClipMenu({
  x,
  y,
  onClose,
  onAddFirstFree,
  onAddSlot,
}: {
  x: number;
  y: number;
  onClose: () => void;
  onAddFirstFree: () => void;
  onAddSlot: (slotIndex: number) => void;
}) {
  return (
    <>
      <button type="button" className="timeline__menu-backdrop" aria-label="Close menu" onClick={onClose} />
      <div className="timeline__menu" style={{ left: x, top: y }} role="menu">
        <button type="button" className="timeline__menu-item" onClick={onAddFirstFree}>
          Add to first free slot
        </button>
        <p className="muted timeline__menu-label">Add to scene</p>
        {Array.from({ length: SESSION_SLOT_COUNT }).map((_, slotIndex) => (
          <button
            key={slotIndex}
            type="button"
            className="timeline__menu-item"
            onClick={() => onAddSlot(slotIndex)}
          >
            Scene {slotIndex + 1}
          </button>
        ))}
      </div>
    </>
  );
}

function diffMarkerForClip(
  diff: AiDiff | null,
  clipId: string,
  trackId: string,
): 'added' | 'changed' | 'removed' | null {
  if (!diff) return null;
  for (const item of diff.items) {
    if (item.entity === 'clip' && item.clipId === clipId) {
      return item.kind;
    }
    if (item.entity === 'track' && item.trackId === trackId && item.kind === 'added') {
      return 'added';
    }
  }
  return null;
}