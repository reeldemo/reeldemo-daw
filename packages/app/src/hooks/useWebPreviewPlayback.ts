import { WebAudioPreviewEngine } from '@reeldemo/audio';
import type { Project } from '@reeldemo/core';
import { useCallback, useEffect, useRef } from 'react';

/** Fallback when Electron / native engine IPC is unavailable (dev web shell). */
export function useWebPreviewPlayback(project: Project | null) {
  const engineRef = useRef<WebAudioPreviewEngine | null>(null);

  useEffect(() => {
    return () => {
      void engineRef.current?.disconnect();
      engineRef.current = null;
    };
  }, []);

  const play = useCallback(async () => {
    if (!project) return;
    if (!engineRef.current) {
      engineRef.current = new WebAudioPreviewEngine();
    }
    await engineRef.current.playProject(project);
  }, [project]);

  const stop = useCallback(async () => {
    await engineRef.current?.stop();
  }, []);

  return { play, stop, engineLabel: 'Preview engine' as const };
}