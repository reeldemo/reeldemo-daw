import type { AiDiff, AiDiffItem } from '@reeldemo/commands';
import type { Project } from '@reeldemo/core';

import {
  formatAddedTrackLabel,
  visibleDiffEntries,
} from '../lib/ai-diff-display.js';

export function AiDiffPanel({
  diff,
  directApply,
  onDirectApplyChange,
  onAcceptAll,
  onAcceptSelected,
  onDiscard,
  onApplyItem,
  onDiscardItem,
  onPreviewPendingOnly,
  onPreviewWithArrangement,
  reviewMode,
  onReviewModeChange,
  selectedItems,
  onToggleItem,
}: {
  diff: AiDiff | null;
  directApply: boolean;
  onDirectApplyChange: (v: boolean) => void;
  onAcceptAll: () => void;
  onAcceptSelected: () => void;
  onDiscard: () => void;
  onApplyItem: (index: number) => void;
  onDiscardItem: (index: number) => void;
  onPreviewPendingOnly: () => void;
  onPreviewWithArrangement: () => void;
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
          {diff.importReport ? (
            <p className="muted ai-diff__import-report" role="status">
              Import: {diff.importReport.warnings.length} warning(s),{' '}
              {diff.importReport.dropped.length} dropped
            </p>
          ) : null}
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
      <div className="ai-diff__preview">
        <button type="button" className="btn btn--ghost" onClick={onPreviewPendingOnly}>
          Preview pending
        </button>
        <button type="button" className="btn btn--ghost" onClick={onPreviewWithArrangement}>
          Preview with arrangement
        </button>
      </div>
      <div className="ai-diff__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={reviewMode && selectedItems.size > 0 ? onAcceptSelected : onAcceptAll}
        >
          {reviewMode && selectedItems.size > 0 ? `Apply ${selectedItems.size} selected` : 'Accept all'}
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
        {visibleDiffEntries(diff).map(({ item, index }) => (
          <li key={`${item.entity}-${index}`}>
            {reviewMode ? (
              <DiffReviewRow
                item={item}
                index={index}
                staged={diff.stagedProject}
                selected={selectedItems.has(index)}
                onToggle={() => onToggleItem(index)}
                onApply={() => onApplyItem(index)}
                onDiscard={() => onDiscardItem(index)}
              />
            ) : (
              <DiffLine item={item} staged={diff.stagedProject} />
            )}
          </li>
        ))}
      </ul>
      {reviewMode ? (
        <p className="muted">Apply or discard each change individually over the command bus.</p>
      ) : null}
    </section>
  );
}

function DiffReviewRow({
  item,
  index,
  staged,
  selected,
  onToggle,
  onApply,
  onDiscard,
}: {
  item: AiDiffItem;
  index: number;
  staged: Project;
  selected: boolean;
  onToggle: () => void;
  onApply: () => void;
  onDiscard: () => void;
}) {
  void index;
  return (
    <div className="ai-diff__item">
      <label className="ai-diff__item-select">
        <input type="checkbox" checked={selected} onChange={onToggle} />
      </label>
      <DiffLine item={item} staged={staged} />
      <div className="ai-diff__item-actions">
        <button type="button" className="btn btn--ghost" title="Apply this change" onClick={onApply}>
          Apply
        </button>
        <button type="button" className="btn btn--ghost" title="Discard this change" onClick={onDiscard}>
          Discard
        </button>
      </div>
    </div>
  );
}

export function DiffLine({ item, staged }: { item: AiDiffItem; staged?: Project }) {
  const prefix = item.kind === 'added' ? '+' : item.kind === 'removed' ? '−' : '~';
  if (staged && item.entity === 'track' && item.kind === 'added') {
    return (
      <span className={`diff-marker diff-marker--${item.kind}`}>
        {prefix} {formatAddedTrackLabel(item, staged)}
      </span>
    );
  }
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