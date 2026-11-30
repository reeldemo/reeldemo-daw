import type { AiDiff, AiDiffItem } from '@reeldemo/commands';

export function AiDiffPanel({
  diff,
  directApply,
  onDirectApplyChange,
  onAcceptAll,
  onDiscard,
  reviewMode,
  onReviewModeChange,
  selectedItems,
  onToggleItem,
}: {
  diff: AiDiff | null;
  directApply: boolean;
  onDirectApplyChange: (v: boolean) => void;
  onAcceptAll: () => void;
  onDiscard: () => void;
  reviewMode: boolean;
  onReviewModeChange: (v: boolean) => void;
  selectedItems: Set<number>;
  onToggleItem: (index: number) => void;
}) {
  if (!diff) return null;

  return (
    <section className="ai-diff" aria-label="AI Diff review">
      <header className="ai-diff__header">
        <div>
          <strong>{diff.label}</strong>
          <p className="muted">{diff.items.length} change(s) on the timeline</p>
        </div>
        <label className="ai-diff__toggle">
          <input
            type="checkbox"
            checked={directApply}
            onChange={(e) => onDirectApplyChange(e.target.checked)}
          />
          Direct apply (default off)
        </label>
      </header>
      <div className="ai-diff__actions">
        <button type="button" className="btn btn--primary" onClick={onAcceptAll}>
          Accept all
        </button>
        <button
          type="button"
          className={`btn btn--ghost ${reviewMode ? 'btn--primary' : ''}`}
          onClick={() => onReviewModeChange(!reviewMode)}
        >
          Review each
        </button>
        <button type="button" className="btn btn--ghost" onClick={onDiscard}>
          Discard
        </button>
      </div>
      <ul className="ai-diff__list">
        {diff.items.map((item, index) => (
          <li key={`${item.entity}-${index}`}>
            {reviewMode ? (
              <label className="ai-diff__item">
                <input
                  type="checkbox"
                  checked={selectedItems.has(index)}
                  onChange={() => onToggleItem(index)}
                />
                <DiffLine item={item} />
              </label>
            ) : (
              <DiffLine item={item} />
            )}
          </li>
        ))}
      </ul>
      {reviewMode ? (
        <p className="muted">Per-item accept applies on Accept all in M1 (stub).</p>
      ) : null}
    </section>
  );
}

export function DiffLine({ item }: { item: AiDiffItem }) {
  const prefix = item.kind === 'added' ? '+' : item.kind === 'removed' ? '−' : '~';
  const id =
    item.entity === 'track'
      ? item.trackId
      : item.entity === 'clip'
        ? item.clipId
        : item.noteId;
  return (
    <span className={`diff-marker diff-marker--${item.kind}`}>
      {prefix} {item.entity} {id}
    </span>
  );
}