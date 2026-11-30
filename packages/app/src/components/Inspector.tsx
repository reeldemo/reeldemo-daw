import type { Clip, Project } from '@reeldemo/core';

import type { ModeRung } from '../hooks/useDawSession.js';
import { EffectsPanel } from './EffectsPanel.js';
import { MixerStrip } from './MixerStrip.js';

export type DetailView = 'piano_roll' | 'clip_launcher';

export function Inspector({
  project,
  modeRung,
  selectedClip,
  detailView,
  onDetailViewChange,
  canExport,
  onExportMixdown,
  onExportMidi,
  onImportMidi,
  onImportFile,
  onExportDawproject,
  onExportStems,
  exportStatus,
}: {
  project: Project;
  modeRung: ModeRung;
  selectedClip: Clip | null;
  detailView: DetailView;
  onDetailViewChange: (v: DetailView) => void;
  canExport: boolean;
  onExportMixdown: () => void;
  onExportMidi: () => void;
  onImportMidi: () => void;
  onImportFile?: () => void;
  onExportDawproject: () => void;
  onExportStems: () => void;
  exportStatus?: string;
}) {
  return (
    <aside className="inspector" aria-label="Inspector">
      <div className="inspector__tabs">
        <button
          type="button"
          className={`chip ${detailView === 'piano_roll' ? 'chip--active' : ''}`}
          onClick={() => onDetailViewChange('piano_roll')}
        >
          Piano roll
        </button>
        <button
          type="button"
          className={`chip ${detailView === 'clip_launcher' ? 'chip--active' : ''}`}
          onClick={() => onDetailViewChange('clip_launcher')}
        >
          Clip launcher
        </button>
      </div>
      <p className="muted inspector__detail-hint">
        Piano roll &amp; clip launcher open in the detail panel below the timeline.
      </p>
      <MixerStrip project={project} modeRung={modeRung} />
      {modeRung === 'produce' || modeRung === 'arrange' ? <EffectsPanel /> : null}
      <section className="inspector__clip">
        <h3 className="muted">Selection</h3>
        {selectedClip ? (
          <ul className="inspector__meta">
            <li>{selectedClip.name}</li>
            <li>
              {selectedClip.lengthBeats} beats ·{' '}
              {selectedClip.kind === 'midi' ? `${selectedClip.notes.length} notes` : 'audio clip'}
            </li>
          </ul>
        ) : (
          <p className="muted">No clip selected</p>
        )}
      </section>
      <section className="inspector__export">
        <h3 className="muted">Import / Export</h3>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onImportMidi}>
          Import MIDI
        </button>
        {onImportFile ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={onImportFile}>
            Import file…
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={!canExport}
          onClick={onExportMixdown}
        >
          Mixdown (WAV)
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={!canExport}
          onClick={onExportStems}
        >
          Stems…
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onExportMidi}>
          Export MIDI
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={!canExport}
          onClick={onExportDawproject}
        >
          DAWproject
        </button>
        {exportStatus ? <p className="muted">{exportStatus}</p> : null}
        {!canExport ? (
          <p className="muted">Export locks after trial — editing stays free.</p>
        ) : null}
      </section>
    </aside>
  );
}