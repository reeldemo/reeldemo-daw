import type { AiDiff } from '@reeldemo/commands';
import type { Project } from '@reeldemo/core';
import { getClipsForTrack } from '@reeldemo/core';

const PX_PER_BEAT = 18;
const LANE = 52;

export function Timeline({
  project,
  pendingAiDiff,
  selectedClipId,
  onSelectClip,
}: {
  project: Project;
  pendingAiDiff: AiDiff | null;
  selectedClipId: string | null;
  onSelectClip: (clipId: string) => void;
}) {
  const totalBeats = Math.max(
    16,
    ...Object.values(project.clips).map((c) => c.startBeat + c.lengthBeats),
  );
  const width = totalBeats * PX_PER_BEAT;

  return (
    <div className="timeline" aria-label="Arrangement timeline">
      <div className="timeline__sections muted">
        <span>Intro</span>
        <span>Build</span>
        <span>Drop</span>
        <span>Outro</span>
      </div>
      {pendingAiDiff ? (
        <div className="timeline__diff-banner" role="status">
          AI Diff preview on timeline (+ added · ~ changed · − removed)
        </div>
      ) : null}
      <div className="timeline__scroll">
        <div className="timeline__grid" style={{ width }}>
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
                      className={`timeline__clip ${selectedClipId === clip.id ? 'timeline__clip--sel' : ''}`}
                      style={{
                        left: clip.startBeat * PX_PER_BEAT,
                        width: clip.lengthBeats * PX_PER_BEAT - 4,
                      }}
                      onClick={() => onSelectClip(clip.id)}
                    >
                      {marker ? (
                        <span className={`diff-marker diff-marker--${marker}`}>{marker}</span>
                      ) : null}
                      <span className="timeline__clip-label">{clip.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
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