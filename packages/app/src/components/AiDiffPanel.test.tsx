import { computeAiDiff, executeBatch, stubAiCommandBatch } from '@reeldemo/commands';
import { createEmptyProject } from '@reeldemo/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AiDiffPanel } from './AiDiffPanel.js';

const AI = { kind: 'ai' as const, id: 'ai', displayName: 'AI' };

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
});