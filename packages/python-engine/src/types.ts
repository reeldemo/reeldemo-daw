/** Offline render / numpy pipeline sidecar (bundled later; M1 interface only). */

export type PythonEngineState = 'unconfigured' | 'starting' | 'ready' | 'error';

export interface PythonEngineHealth {
  state: PythonEngineState;
  message?: string;
}

export interface PythonEngineSidecar {
  readonly kind: 'python-sidecar';
  getHealth(): Promise<PythonEngineHealth>;
  /** Future: offline compose / stem render against repo pipeline. */
  ping(): Promise<{ ok: boolean }>;
}