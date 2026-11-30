import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.dirname(fileURLToPath(import.meta.url));

/** Env var and config keys for locating the real `reeldemo-engine` binary. */
export const ENGINE_BINARY_ENV = 'REELDEMO_ENGINE_BINARY';
/** Repo root for file-mode renders (`assets/` must resolve); defaults from binary path. */
export const ENGINE_DIR_ENV = 'REELDEMO_ENGINE_DIR';

export type NativeEngineBackend = 'wav-stub' | 'mock-stdio' | 'native-file';

export interface NativeEngineConfig {
  /** Absolute path to the native engine executable; empty to use stub fallback. */
  binaryPath: string;
  /** Working directory for file-mode engine (repo root with `assets/`). */
  engineDir: string;
  pingIntervalMs: number;
  pingTimeoutMs: number;
  maxRestarts: number;
  renderTimeoutMs: number;
}

export const DEFAULT_NATIVE_ENGINE_CONFIG: NativeEngineConfig = {
  binaryPath: '',
  engineDir: '',
  pingIntervalMs: 5_000,
  pingTimeoutMs: 2_000,
  maxRestarts: 3,
  renderTimeoutMs: 60_000,
};

export function isMockEngineScript(binaryPath: string): boolean {
  return binaryPath.endsWith('.mjs') || binaryPath.endsWith('.js');
}

export function inferEngineRepoRoot(binaryPath: string): string {
  const normalized = path.resolve(binaryPath);
  const base = path.basename(normalized);
  const parent = path.dirname(normalized);
  if (base === 'reeldemo-engine' && parent.endsWith(`${path.sep}build`)) {
    return path.dirname(parent);
  }
  const grandparent = path.dirname(parent);
  if (path.basename(parent) === 'build' && path.basename(grandparent) !== 'build') {
    return grandparent;
  }
  return parent;
}

export function resolveEngineWorkingDirectory(
  binaryPath: string,
  config: Pick<NativeEngineConfig, 'engineDir'>,
): string {
  const fromConfig = config.engineDir?.trim();
  if (fromConfig) return path.resolve(fromConfig);
  const fromEnv = process.env[ENGINE_DIR_ENV]?.trim();
  if (fromEnv) return path.resolve(fromEnv);
  return inferEngineRepoRoot(binaryPath);
}

export function resolveNativeEngineConfig(
  overrides?: Partial<NativeEngineConfig>,
): NativeEngineConfig {
  const fromEnv = process.env[ENGINE_BINARY_ENV]?.trim() ?? '';
  const engineDir = process.env[ENGINE_DIR_ENV]?.trim() ?? '';
  return {
    ...DEFAULT_NATIVE_ENGINE_CONFIG,
    binaryPath: fromEnv,
    engineDir,
    ...overrides,
  };
}

export function classifyBinaryPath(binaryPath: string): NativeEngineBackend | null {
  if (!binaryPath) return null;
  if (isMockEngineScript(binaryPath)) return 'mock-stdio';
  return 'native-file';
}

/** Human-readable status for UI logs. */
export function describeNativeBackend(backend: NativeEngineBackend): string {
  switch (backend) {
    case 'native-file':
      return 'Native AI engine (file render transport).';
    case 'mock-stdio':
      return 'Mock engine (stdio sine preview) — not the li wavetable binary.';
    case 'wav-stub':
      return 'WAV stub fallback (configure REELDEMO_ENGINE_BINARY for real audio).';
  }
}

/** Default mock engine used in CI when no production binary is present. */
export function defaultMockEnginePath(): string {
  return path.join(pkgRoot, '..', 'scripts', 'mock-engine.mjs');
}