export type PromptMode = 'simple' | 'advanced';

export interface PromptChips {
  scope: 'whole_song' | 'selection';
  targetLength: string;
  variants: string;
  style: string;
}

const DEFAULT_CHIPS: PromptChips = {
  scope: 'whole_song',
  targetLength: '2:00',
  variants: 'v1',
  style: 'House',
};

export function PromptBar({
  value,
  onChange,
  mode,
  onModeChange,
  chips,
  onChipsChange,
  onGenerate,
  aiLocked,
  offlineDemo,
}: {
  value: string;
  onChange: (v: string) => void;
  mode: PromptMode;
  onModeChange: (m: PromptMode) => void;
  chips: PromptChips;
  onChipsChange: (c: PromptChips) => void;
  onGenerate: () => void;
  aiLocked: boolean;
  offlineDemo?: boolean;
}) {
  return (
    <section className="prompt-bar" aria-label="Prompt bar">
      <div className="prompt-bar__mode">
        <button
          type="button"
          className={`chip ${mode === 'simple' ? 'chip--active' : ''}`}
          onClick={() => onModeChange('simple')}
        >
          Simple
        </button>
        <button
          type="button"
          className={`chip ${mode === 'advanced' ? 'chip--active' : ''}`}
          onClick={() => onModeChange('advanced')}
        >
          Advanced
        </button>
      </div>
      <div className="prompt-bar__chips">
        <button
          type="button"
          className="chip"
          onClick={() =>
            onChipsChange({
              ...chips,
              scope: chips.scope === 'whole_song' ? 'selection' : 'whole_song',
            })
          }
        >
          {chips.scope === 'whole_song' ? '@song' : '@selection'}
        </button>
        <button
          type="button"
          className="chip"
          onClick={() => cycleLength(chips, onChipsChange)}
        >
          {chips.targetLength}
        </button>
        <button
          type="button"
          className="chip"
          onClick={() => cycleVariant(chips, onChipsChange)}
        >
          {chips.variants}
        </button>
        {mode === 'advanced' ? (
          <button type="button" className="chip">
            {chips.style}
          </button>
        ) : null}
      </div>
      <input
        className="prompt-bar__input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Describe your track…"
        aria-label="AI prompt"
        disabled={aiLocked}
      />
      <button
        type="button"
        className="btn btn--primary"
        onClick={onGenerate}
        disabled={aiLocked}
      >
        Generate
        {offlineDemo ? <span className="ai-offline-badge">Offline demo</span> : null}
      </button>
    </section>
  );
}

function cycleLength(chips: PromptChips, onChipsChange: (c: PromptChips) => void) {
  const order = ['0:30', '1:00', '2:00', '3:00'];
  const i = order.indexOf(chips.targetLength);
  const next = order[(i + 1) % order.length] ?? '2:00';
  onChipsChange({ ...chips, targetLength: next });
}

function cycleVariant(chips: PromptChips, onChipsChange: (c: PromptChips) => void) {
  const order = ['v1', 'v2', 'v3'];
  const i = order.indexOf(chips.variants);
  const next = order[(i + 1) % order.length] ?? 'v1';
  onChipsChange({ ...chips, variants: next });
}

export { DEFAULT_CHIPS };