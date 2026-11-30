import {
  addClip,
  addTrack,
  assignSessionSlot,
  createEmptyProject,
  defaultTrackFields,
  ensureSessionRows,
} from '@reeldemo/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ClipLauncher } from './ClipLauncher.js';

describe('ClipLauncher', () => {
  it('launches scene via command bus', () => {
    const project = createEmptyProject();
    const track = addTrack(project, {
      id: 'trk_1',
      name: 'Drums',
      color: '#333',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Drums', 'drums'),
    });
    addClip(project, {
      id: 'clp_1',
      name: 'Beat',
      kind: 'midi',
      trackId: track.id,
      startBeat: 0,
      lengthBeats: 4,
      notes: [],
    });
    ensureSessionRows(project);
    assignSessionSlot(project, track.id, 0, 'clp_1');

    const onDispatch = vi.fn().mockResolvedValue(undefined);
    render(
      <ClipLauncher project={project} onSelectClip={() => {}} onDispatch={onDispatch} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Launch scene 1' }));
    expect(onDispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'launch_scene', payload: { sceneIndex: 0 } }),
    );
  });

});