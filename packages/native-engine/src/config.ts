import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.dirname(fileURLToPath(import.meta.url));

/** Env var and config keys for locating the real `reeldemo-engine` binary. */
export const ENGINE_BINARY_ENV = 'REELDEMO_ENGINE_BINARY';

export interface NativeEngineConfig {
  /** Absolute path to the native engine executable; empty to use stub fallback. */
  binaryPath: string;
  pingIntervalMs: number;
  pingTimeoutMs: number;
  maxRestarts: number;
  renderTimeoutMs: number;
}

export const DEFAULT_NATIVE_ENGINE_CONFIG: NativeEngineConfig = {
  binaryPath: '',
  pingIntervalMs: 5_000,
  pingTimeoutMs: 2_000,
  maxRestarts: 3,
  renderTimeoutMs: 60_000,
};

export function resolveNativeEngineConfig(
  overrides?: Partial<NativeEngineConfig>,
): NativeEngineConfig {
  const fromEnv = process.env[ENGINE_BINARY_ENV]?.trim() ?? '';
  return {
    ...DEFAULT_NATIVE_ENGINE_CONFIG,
    binaryPath: fromEnv,
    ...overrides,
  };
}

/** Default mock engine used in CI when no production binary is present. */
export function defaultMockEnginePath(): string {
  return path.join(pkgRoot, '..', 'scripts', 'mock-engine.mjs');
}