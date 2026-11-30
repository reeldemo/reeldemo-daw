import type { PythonEngineHealth, PythonEngineSidecar } from './types.js';

export class StubPythonEngineSidecar implements PythonEngineSidecar {
  readonly kind = 'python-sidecar' as const;

  async getHealth(): Promise<PythonEngineHealth> {
    return {
      state: 'unconfigured',
      message: 'Python pipeline not bundled in M1; Web Audio preview only.',
    };
  }

  async ping(): Promise<{ ok: boolean }> {
    return { ok: false };
  }
}