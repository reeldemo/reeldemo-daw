import { RenderedBufferPlayer } from '@reeldemo/audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { DawBridge } from '../bridge.js';
import type { AiDiff, Project } from '../bridge.js';

const DEBOUNCE_MS = 350;

export type PlaybackEngineMode = 'native-buffer' | 'preview-engine';

export function useRenderedPlayback(
  bridge: DawBridge,
  project: Project | null,
  pendingAiDiff: AiDiff | null,
) {
  const playerRef = useRef<RenderedBufferPlayer | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [engineMode, setEngineMode] = useState<PlaybackEngineMode>(
    bridge.isElectron ? 'native-buffer' : 'preview-engine',
  );
  const [loop, setLoop] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadFrame, setPlayheadFrame] = useState(0);
  const [engineAvailable, setEngineAvailable] = useState(bridge.isElectron);
  const [enginePlaybackLabel, setEnginePlaybackLabel] = useState<string | undefined>();
  const [playbackSampleRate, setPlaybackSampleRate] = useState(44_100);

  const ensurePlayer = useCallback(() => {
    if (!playerRef.current) {
      playerRef.current = new RenderedBufferPlayer();
    }
    return playerRef.current;
  }, []);

  const loadPcmResult = useCallback(
    async (result: Awaited<ReturnType<DawBridge['renderPlaybackBuffer']>>) => {
      setEngineAvailable(result.engineAvailable);
      const pcmBytes =
        result.pcm instanceof ArrayBuffer
          ? new Uint8Array(result.pcm)
          : new Uint8Array(result.pcm as Uint8Array);
      const copy = new Int16Array(pcmBytes.byteLength / 2);
      copy.set(new Int16Array(pcmBytes.buffer, pcmBytes.byteOffset, pcmBytes.byteLength / 2));
      const player = ensurePlayer();
      player.setLoop(loop);
      setPlaybackSampleRate(result.sampleRate);
      await player.setBuffer({
        sampleRate: result.sampleRate,
        channels: result.channels,
        frameLength: result.frameLength,
        pcm: copy.buffer,
      });
    },
    [ensurePlayer, loop],
  );

  const fetchBuffer = useCallback(async () => {
    if (!bridge.isElectron || !project) return;
    setIsRendering(true);
    try {
      const result = await bridge.renderPlaybackBuffer();
      await loadPcmResult(result);
      setEngineMode('native-buffer');
    } finally {
      setIsRendering(false);
    }
  }, [bridge, loadPcmResult, project]);

  const playAiDiffPreview = useCallback(
    async (includeExisting: boolean) => {
      if (!bridge.isElectron) return;
      setIsRendering(true);
      try {
        const result = await bridge.renderPlaybackBuffer({ aiDiffIncludeExisting: includeExisting });
        await loadPcmResult(result);
        const player = ensurePlayer();
        player.setLoop(false);
        await player.play();
        setIsPlaying(true);
      } finally {
        setIsRendering(false);
      }
    },
    [bridge, ensurePlayer, loadPcmResult],
  );

  useEffect(() => {
    if (!bridge.isElectron || !project) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void fetchBuffer();
    }, DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [bridge.isElectron, fetchBuffer, pendingAiDiff, project]);

  useEffect(() => {
    if (!bridge.isElectron) return;
    void bridge.getRenderEngineInfo().then((info) => {
      setEngineAvailable(info.engineAvailable);
      setEnginePlaybackLabel(info.statusMessage);
      if (info.mock) {
        console.info('[reeldemo] playback backend: mock stdio engine');
      } else if (info.stub) {
        console.info('[reeldemo] playback backend: WAV stub (no REELDEMO_ENGINE_BINARY)');
      } else if (info.backend === 'native-file') {
        console.info('[reeldemo] playback backend: native li engine (file transport)');
      }
    });
  }, [bridge]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const player = playerRef.current;
      if (player) {
        setPlayheadFrame(player.getPlayheadFrame());
        setIsPlaying(player.getState() === 'playing');
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    return () => {
      void playerRef.current?.disconnect();
      playerRef.current = null;
    };
  }, []);

  const play = useCallback(async () => {
    if (!bridge.isElectron) return;
    const player = ensurePlayer();
    if (!player.getPayload()) {
      await fetchBuffer();
    }
    player.setLoop(loop);
    await player.play();
    setIsPlaying(true);
  }, [bridge.isElectron, ensurePlayer, fetchBuffer, loop]);

  const stop = useCallback(async () => {
    await playerRef.current?.stop();
    setIsPlaying(false);
  }, []);

  const toggleLoop = useCallback(() => {
    setLoop((prev) => {
      const next = !prev;
      playerRef.current?.setLoop(next);
      return next;
    });
  }, []);

  return {
    engineMode,
    engineAvailable,
    enginePlaybackLabel,
    isRendering,
    isPlaying,
    loop,
    playheadFrame,
    play,
    stop,
    toggleLoop,
    playAiDiffPreview,
    setEngineMode,
    playbackSampleRate,
  };
}