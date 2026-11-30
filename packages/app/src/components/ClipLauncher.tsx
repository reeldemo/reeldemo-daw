import type { Project } from '@reeldemo/core';
import { getClipsForTrack } from '@reeldemo/core';

export function ClipLauncher({
  project,
  onSelectClip,
}: {
  project: Project;
  onSelectClip: (clipId: string) => void;
}) {
  return (
    <div className="clip-launcher">
      <header className="clip-launcher__header">
        <strong>Session</strong>
        <span className="muted">Hold to loop · jam AI variations</span>
      </header>
      {project.tracks.map((track) => (
        <div key={track.id} className="clip-launcher__row">
          <span className="clip-launcher__track">{track.name}</span>
          <div className="clip-launcher__slots">
            {getClipsForTrack(project, track.id).map((clip, index) => (
              <button
                type="button"
                key={clip.id}
                className="clip-launcher__slot"
                onClick={() => onSelectClip(clip.id)}
              >
                <span className="muted">Slot {index + 1}</span>
                {clip.name}
              </button>
            ))}
            <button type="button" className="clip-launcher__slot clip-launcher__slot--empty">
              + AI variation
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}