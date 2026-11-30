import type { Project } from '@reeldemo/core';

import type { ModeRung } from '../hooks/useDawSession.js';

export function MixerStrip({ project, modeRung }: { project: Project; modeRung: ModeRung }) {
  const tracks = project.tracks.slice(0, Math.min(faderCount(modeRung), project.tracks.length));

  return (
    <div className="mixer">
      <header className="mixer__header">
        <strong>Mixer</strong>
        <span className="muted">{tracks.length} faders</span>
      </header>
      <div className="mixer__faders">
        {tracks.map((track) => (
          <div key={track.id} className="mixer__channel">
            <span className="mixer__label">{track.name}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              defaultValue={track.volume}
              aria-label={`${track.name} volume`}
            />
            <div className="mixer__buttons">
              <button type="button" className="chip chip--ghost" aria-pressed={track.muted}>
                M
              </button>
              {modeRung === 'produce' ? (
                <button type="button" className="chip chip--ghost" aria-pressed={track.solo}>
                  S
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function faderCount(mode: ModeRung): number {
  switch (mode) {
    case 'sketch':
      return 2;
    case 'beat':
      return 4;
    case 'arrange':
      return 4;
    case 'produce':
      return 8;
    default:
      return 4;
  }
}