import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_CHIPS, PromptBar } from './PromptBar.js';

describe('PromptBar', () => {
  afterEach(() => cleanup());
  it('renders Simple/Advanced and cycles variant chip', () => {
  const onChipsChange = vi.fn();
  render(
    <PromptBar
      value="test"
      onChange={() => {}}
      mode="simple"
      onModeChange={() => {}}
      chips={{ ...DEFAULT_CHIPS, variants: 'v1' }}
      onChipsChange={onChipsChange}
      onGenerate={() => {}}
      aiLocked={false}
    />,
  );

    fireEvent.click(screen.getByRole('button', { name: 'v1' }));
    expect(onChipsChange).toHaveBeenCalledWith(expect.objectContaining({ variants: 'v2' }));
  });

  it('disables generate when AI locked', () => {
    render(
      <PromptBar
        value=""
        onChange={() => {}}
        mode="simple"
        onModeChange={() => {}}
        chips={DEFAULT_CHIPS}
        onChipsChange={() => {}}
        onGenerate={() => {}}
        aiLocked
      />,
    );
    expect(screen.getByRole('button', { name: 'Generate' }).hasAttribute('disabled')).toBe(true);
  });
});