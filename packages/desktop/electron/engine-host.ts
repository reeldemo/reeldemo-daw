import { defaultMockEnginePath, NativeRenderEngine } from '@reeldemo/native-engine';

/** Shared native render process for playback IPC and export in Electron main. */
export function createNativeRenderEngine(): NativeRenderEngine {
  const fromEnv = process.env.REELDEMO_ENGINE_BINARY?.trim();
  const binaryPath = fromEnv || defaultMockEnginePath();
  return new NativeRenderEngine({
    binaryPath,
    pingIntervalMs: 30_000,
  });
}