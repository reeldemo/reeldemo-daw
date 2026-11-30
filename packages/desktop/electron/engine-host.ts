import { NativeRenderEngine } from '@reeldemo/native-engine';

/** Shared native render process for playback IPC and export in Electron main. */
export function createNativeRenderEngine(): NativeRenderEngine {
  return new NativeRenderEngine({
    pingIntervalMs: 30_000,
  });
}