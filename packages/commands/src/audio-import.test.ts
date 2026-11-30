import { createEmptyProject } from '@reeldemo/core';
import { synthPcm16Wav } from '@reeldemo/interop-audio';
import { describe, expect, it } from 'vitest';

import { stageAudioImportPreview } from './audio-import.js';

describe('stageAudioImportPreview', () => {
  it('stages audio track and clip in AI Diff', async () => {
    const project = createEmptyProject();
    const wav = synthPcm16Wav({ frames: 4410 });
    const result = await stageAudioImportPreview(project, {
      fileName: 'kick.wav',
      fileBytes: wav,
      startBeat: 4,
    });
    expect(result.diff.items.length).toBeGreaterThanOrEqual(2);
    expect(result.diff.label).toBe('Audio import');
    const staged = result.diff.stagedProject;
    const audioTrack = staged.tracks.find((t) => t.type === 'audio');
    expect(audioTrack).toBeDefined();
    const clip = Object.values(staged.clips).find((c) => c.kind === 'audio');
    expect(clip?.kind).toBe('audio');
    if (clip && clip.kind === 'audio') {
      expect(clip.sourcePath.startsWith('media/')).toBe(true);
      expect(clip.waveformPeaks?.length).toBeGreaterThan(0);
    }
  });
});