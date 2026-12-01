import { normalizeSymbolicSketchPayload, sketchResultSchema } from '@reeldemo/ai-provider';
import { computeAiDiff, executeBatch, sketchToCommandBatch, stubAiCommandBatch } from '@reeldemo/commands';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEmptyProject } from '@reeldemo/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AiDiffPanel } from './AiDiffPanel.js';

const AI = { kind: 'ai' as const, id: 'ai', displayName: 'AI' };

function compactWarmBassDiff() {
  const path = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../../ai-provider/test/fixtures/compact-warm-bass-soft-beat.json',
  );
  const sketch = sketchResultSchema.parse(
    normalizeSymbolicSketchPayload(JSON.parse(readFileSync(path, 'utf8'))),
  );
  const base = createEmptyProject();
  const staged = structuredClone(base);
  executeBatch(staged, sketchToCommandBatch(sketch, AI));
  return computeAiDiff(base, staged);
}

describe('AiDiffPanel', () => {
  it('shows accept all and direct apply toggle', () => {
    const base = createEmptyProject();
    const staged = structuredClone(base);
    executeBatch(staged, stubAiCommandBatch('groove', AI));
    const diff = computeAiDiff(base, staged);

    const onDirect = vi.fn();
    render(
      <AiDiffPanel
        diff={diff}
        directApply={false}
        onDirectApplyChange={onDirect}
        onAcceptAll={() => {}}
        onAcceptSelected={() => {}}
        onDiscard={() => {}}
        onApplyItem={() => {}}
        onDiscardItem={() => {}}
        onPreviewPendingOnly={() => {}}
        onPreviewWithArrangement={() => {}}
        reviewMode={false}
        onReviewModeChange={() => {}}
        selectedItems={new Set()}
        onToggleItem={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Accept all' }));
    const toggle = screen.getByRole('checkbox');
    fireEvent.click(toggle);
    expect(onDirect).toHaveBeenCalledWith(true);
  });

  it('renders grouped track labels without internal ids', () => {
    const diff = compactWarmBassDiff();
    const { container } = render(
      <AiDiffPanel
        diff={diff}
        directApply={false}
        onDirectApplyChange={() => {}}
        onAcceptAll={() => {}}
        onAcceptSelected={() => {}}
        onDiscard={() => {}}
        onApplyItem={() => {}}
        onDiscardItem={() => {}}
        onPreviewPendingOnly={() => {}}
        onPreviewWithArrangement={() => {}}
        reviewMode={false}
        onReviewModeChange={() => {}}
        selectedItems={new Set()}
        onToggleItem={() => {}}
      />,
    );
    const text = container.textContent ?? '';
    expect(text).toMatch(/Warm Bass/);
    expect(text).not.toMatch(/\b(trk|clp)_/);
  });

  it('shows review hint on its own row without jargon', () => {
    const diff = compactWarmBassDiff();
    render(
      <AiDiffPanel
        diff={diff}
        directApply={false}
        onDirectApplyChange={() => {}}
        onAcceptAll={() => {}}
        onAcceptSelected={() => {}}
        onDiscard={() => {}}
        onApplyItem={() => {}}
        onDiscardItem={() => {}}
        onPreviewPendingOnly={() => {}}
        onPreviewWithArrangement={() => {}}
        reviewMode
        onReviewModeChange={() => {}}
        selectedItems={new Set()}
        onToggleItem={() => {}}
      />,
    );
    expect(screen.getByText('Apply or discard each change.')).toBeTruthy();
    expect(screen.queryByText(/command bus/i)).toBeNull();
  });
});