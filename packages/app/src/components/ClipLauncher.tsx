import type { Command } from '@reeldemo/commands';
import { SESSION_SLOT_COUNT, type Project } from '@reeldemo/core';

import { USER_ACTOR } from '../lib/userActor.js';

const CLIP_MIME = 'application/x-reeldemo-clip-id';

export function ClipLauncher({
  project,
  onSelectClip,
  onDispatch,
}: {
  project: Project;
  onSelectClip: (clipId: string) => void;
  onDispatch: (cmd: Command) => Promise<void>;
}) {
  const session = project.session;
  const quantizeLabel =
    session?.quantizeBeats === 1
      ? '1 bar'
      : session?.quantizeBeats === 0.5
        ? '1/2 bar'
        : `${session?.quantizeBeats ?? 1} beat(s)`;

  return (
    <div className="clip-launcher">
      <header className="clip-launcher__header">
        <div>
          <strong>Session</strong>
          <span className="muted"> · Quantize {quantizeLabel}</span>
        </div>
        <div className="clip-launcher__toolbar">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() =>
              void onDispatch({
                type: 'stop_all_session',
                actor: USER_ACTOR,
                payload: {},
              })
            }
          >
            Stop all
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() =>
              void onDispatch({
                type: 'record_session_to_arrangement',
                actor: USER_ACTOR,
                payload: { startBeat: 0 },
              })
            }
          >
            Record to arrangement
          </button>
        </div>
      </header>
      <div className="clip-launcher__grid">
        <div className="clip-launcher__scene-col">
          <div className="clip-launcher__corner" />
          {Array.from({ length: SESSION_SLOT_COUNT }).map((_, sceneIndex) => (
            <button
              key={sceneIndex}
              type="button"
              className="clip-launcher__scene-btn"
              aria-label={`Launch scene ${sceneIndex + 1}`}
              onClick={() =>
                void onDispatch({
                  type: 'launch_scene',
                  actor: USER_ACTOR,
                  payload: { sceneIndex },
                })
              }
            >
              ▶ {sceneIndex + 1}
            </button>
          ))}
        </div>
        {project.tracks.map((track) => {
          const row = session?.rows.find((r) => r.trackId === track.id);
          return (
            <div key={track.id} className="clip-launcher__track-col">
              <span className="clip-launcher__track" title={track.name}>
                {track.name}
              </span>
              {Array.from({ length: SESSION_SLOT_COUNT }).map((_, slotIndex) => {
                const slot = row?.slots[slotIndex];
                const clip = slot?.clipId ? project.clips[slot.clipId] : null;
                const state = slot?.launchState ?? 'empty';
                const stateClass =
                  state === 'playing'
                    ? 'clip-launcher__slot--playing'
                    : state === 'queued'
                      ? 'clip-launcher__slot--queued'
                      : '';
                return (
                  <button
                    type="button"
                    key={slotIndex}
                    className={`clip-launcher__slot ${clip ? '' : 'clip-launcher__slot--empty'} ${stateClass}`}
                    onDragOver={(e) => {
                      if (e.dataTransfer.types.includes(CLIP_MIME)) {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'copy';
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const clipId = e.dataTransfer.getData(CLIP_MIME);
                      if (!clipId) return;
                      void onDispatch({
                        type: 'set_session_slot',
                        actor: USER_ACTOR,
                        payload: { trackId: track.id, slotIndex, clipId },
                      });
                    }}
                    onClick={() => {
                      if (!clip) return;
                      if (state === 'playing') {
                        void onDispatch({
                          type: 'stop_session_clip',
                          actor: USER_ACTOR,
                          payload: { trackId: track.id, slotIndex },
                        });
                      } else {
                        void onDispatch({
                          type: 'launch_clip',
                          actor: USER_ACTOR,
                          payload: { trackId: track.id, slotIndex },
                        });
                      }
                      onSelectClip(clip.id);
                    }}
                    onDoubleClick={() => clip && onSelectClip(clip.id)}
                  >
                    {clip ? (
                      <>
                        <span className="muted">Scene {slotIndex + 1}</span>
                        {clip.name}
                      </>
                    ) : (
                      <span className="muted">Empty</span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}