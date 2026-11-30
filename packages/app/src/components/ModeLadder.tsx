import type { ModeRung } from '../hooks/useDawSession.js';

const RUNGS: { id: ModeRung; label: string }[] = [
  { id: 'sketch', label: '1 Sketch' },
  { id: 'beat', label: '2 Beat' },
  { id: 'arrange', label: '3 Arrange' },
  { id: 'produce', label: '4 Produce' },
];

export function ModeLadder({
  active,
  onChange,
}: {
  active: ModeRung;
  onChange: (r: ModeRung) => void;
}) {
  return (
    <div className="mode-ladder" role="tablist" aria-label="Mode Ladder">
      <span className="mode-ladder__label">MODE</span>
      {RUNGS.map((rung) => (
        <button
          key={rung.id}
          type="button"
          role="tab"
          aria-selected={active === rung.id}
          className={`chip ${active === rung.id ? 'chip--active' : ''}`}
          onClick={() => onChange(rung.id)}
        >
          {rung.label}
        </button>
      ))}
    </div>
  );
}