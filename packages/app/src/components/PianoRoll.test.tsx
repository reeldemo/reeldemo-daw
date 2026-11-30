import type { Clip } from '@reeldemo/core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PianoRoll } from './PianoRoll.js';

const clip: Clip = {
  id: 'clp_test',
  name: 'Lead',
  kind: 'midi',
  trackId: 'trk_1',
  startBeat: 0,
  lengthBeats: 4,
  notes: [
    {
      id: 'note_1',
      pitch: 60,
      startBeat: 0,
      durationBeats: 1,
      velocity: 100,
    },
  ],
};

describe('PianoRoll', () => {
  afterEach(() => cleanup());

  it('renders notes and snap toolbar', () => {
    render(<PianoRoll clip={clip} onDispatch={async () => {}} />);
    expect(screen.getByText('Lead')).toBeTruthy();
    expect(screen.getByLabelText('Snap grid')).toBeTruthy();
    expect(screen.getByRole('application', { name: /Piano roll for Lead/ })).toBeTruthy();
  });

  it('dispatches quantize command', async () => {
    const dispatch = vi.fn().mockResolvedValue(undefined);
    render(<PianoRoll clip={clip} onDispatch={dispatch} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quantize notes to grid' }));
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'quantize_clip',
          payload: expect.objectContaining({ clipId: 'clp_test', gridBeats: 0.25 }),
        }),
      ),
    );
  });

  it('shows empty state without clip', () => {
    render(<PianoRoll clip={null} onDispatch={async () => {}} />);
    expect(screen.getByText(/Open a clip/)).toBeTruthy();
  });
});