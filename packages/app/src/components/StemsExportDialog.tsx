import { useId, useState } from 'react';

export type StemsExportSettings = {
  format: 'wav' | 'flac';
  bitDepth: 16 | 24;
  tailSeconds: number;
  includeMidi: boolean;
};

export function StemsExportDialog({
  open,
  canExport,
  exportStatus,
  onClose,
  onExport,
}: {
  open: boolean;
  canExport: boolean;
  exportStatus?: string;
  onClose: () => void;
  onExport: (settings: StemsExportSettings) => void;
}) {
  const titleId = useId();
  const [format, setFormat] = useState<'wav' | 'flac'>('wav');
  const [bitDepth, setBitDepth] = useState<16 | 24>(16);
  const [tailSeconds, setTailSeconds] = useState(0);
  const [includeMidi, setIncludeMidi] = useState(true);

  if (!open) return null;

  return (
    <div className="stems-dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="stems-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id={titleId}>Export stems</h3>
        <p className="muted">One file per non-muted track, solo-rendered through the offline engine.</p>
        <label className="stems-dialog__field">
          <span>Format</span>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as 'wav' | 'flac')}
            disabled={!canExport}
          >
            <option value="wav">WAV</option>
            <option value="flac">FLAC</option>
          </select>
        </label>
        <label className="stems-dialog__field">
          <span>Bit depth</span>
          <select
            value={bitDepth}
            onChange={(e) => setBitDepth(Number(e.target.value) as 16 | 24)}
            disabled={!canExport}
          >
            <option value={16}>16-bit PCM</option>
            <option value={24}>24-bit PCM</option>
          </select>
        </label>
        <label className="stems-dialog__field">
          <span>Tail (seconds, max 10)</span>
          <input
            type="number"
            min={0}
            max={10}
            step={0.5}
            value={tailSeconds}
            onChange={(e) => setTailSeconds(Number(e.target.value))}
            disabled={!canExport}
          />
        </label>
        <label className="stems-dialog__field stems-dialog__field--checkbox">
          <input
            type="checkbox"
            checked={includeMidi}
            onChange={(e) => setIncludeMidi(e.target.checked)}
            disabled={!canExport}
          />
          <span>Include MIDI (.mid) per track</span>
        </label>
        {exportStatus ? <p className="muted">{exportStatus}</p> : null}
        <div className="stems-dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn"
            disabled={!canExport}
            onClick={() =>
              onExport({
                format,
                bitDepth,
                tailSeconds,
                includeMidi,
              })
            }
          >
            Export stems…
          </button>
        </div>
      </div>
    </div>
  );
}