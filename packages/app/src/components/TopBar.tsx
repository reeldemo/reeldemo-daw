import type { Project } from '@reeldemo/core';

import type { LicenseUi, ModeRung } from '../hooks/useDawSession.js';
import { ModeLadder } from './ModeLadder.js';

export function TopBar({
  project,
  license,
  modeRung,
  onModeChange,
  onPlay,
  onStop,
  loop,
  onToggleLoop,
  isPlaying,
  isRendering,
  previewEngineLabel,
  aiSidebarOpen,
  onToggleAiSidebar,
  onAbout,
  isElectron,
}: {
  project: Project;
  license: LicenseUi | null;
  modeRung: ModeRung;
  onModeChange: (m: ModeRung) => void;
  onPlay: () => void;
  onStop: () => void;
  loop: boolean;
  onToggleLoop: () => void;
  isPlaying: boolean;
  isRendering: boolean;
  previewEngineLabel?: string;
  aiSidebarOpen: boolean;
  onToggleAiSidebar: () => void;
  onAbout?: () => void;
  isElectron: boolean;
}) {
  const trialLabel =
    license && license.trialDaysRemaining > 0
      ? `Trial · ${license.trialDaysRemaining} days left`
      : 'Trial ended';

  return (
    <header className="top-bar">
      <div className="top-bar__brand">
        <strong>Reeldemo</strong>
        <span className="muted" title="Tempo map and time signature at bar 1">
          {project.name} · {Math.round(project.tempo)} BPM · {project.timeSignature.numerator}/
          {project.timeSignature.denominator}
          {project.tempoMap.length > 1 ? ` · ${project.tempoMap.length} tempo changes` : ''}
          {project.timeSignatureMap.length > 1
            ? ` · ${project.timeSignatureMap.length} meter changes`
            : ''}
        </span>
      </div>
      <ModeLadder active={modeRung} onChange={onModeChange} />
      <div className="top-bar__transport">
        <button type="button" className="chip" onClick={onPlay} disabled={isPlaying}>
          Play
        </button>
        <button type="button" className="chip chip--ghost" onClick={onStop} disabled={!isPlaying}>
          Stop
        </button>
        <button
          type="button"
          className={`chip ${loop ? 'chip--active' : 'chip--ghost'}`}
          onClick={onToggleLoop}
          aria-pressed={loop}
        >
          Loop
        </button>
        {isRendering ? (
          <span className="chip chip--ghost render-indicator" title="Re-rendering mix">
            Rendering…
          </span>
        ) : null}
        {previewEngineLabel ? (
          <span className="chip chip--ghost">{previewEngineLabel}</span>
        ) : null}
        <span className="chip chip--trial">{trialLabel}</span>
        {onAbout ? (
          <button type="button" className="chip chip--ghost" onClick={onAbout}>
            About
          </button>
        ) : null}
        <button
          type="button"
          className={`chip ${aiSidebarOpen ? 'chip--active' : ''}`}
          onClick={onToggleAiSidebar}
          aria-pressed={aiSidebarOpen}
        >
          AI
        </button>
        {!isElectron && import.meta.env?.DEV ? (
          <span className="chip chip--ghost">Dev web</span>
        ) : null}
      </div>
    </header>
  );
}