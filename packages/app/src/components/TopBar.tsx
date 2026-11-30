import type { Project } from '@reeldemo/core';

import type { LicenseUi, ModeRung } from '../hooks/useDawSession.js';
import { ModeLadder } from './ModeLadder.js';

export function TopBar({
  project,
  license,
  modeRung,
  onModeChange,
  onPlay,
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
        <span className="muted">
          {project.name} · {Math.round(project.tempo)} BPM
        </span>
      </div>
      <ModeLadder active={modeRung} onChange={onModeChange} />
      <div className="top-bar__transport">
        <button type="button" className="chip" onClick={onPlay}>
          Play
        </button>
        <button type="button" className="chip chip--ghost" disabled>
          Loop
        </button>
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