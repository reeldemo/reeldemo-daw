/** Offline render / numpy pipeline sidecar (bundled later; M1 interface only). */

export type PythonEngineState = 'unconfigured' | 'starting' | 'ready' | 'error';

export interface PythonEngineHealth {
  state: PythonEngineState;
  message?: string;
}

export interface ExportWavResult {
  format: 'wav';
  byteLength: number;
  stub: boolean;
  message: string;
  sampleRate?: number;
  bitDepth?: 16 | 24;
  savedPath?: string;
}

export interface PythonEngineSidecar {
  readonly kind: 'python-sidecar';
  getHealth(): Promise<PythonEngineHealth>;
  /** Future: offline compose / stem render against repo pipeline. */
  ping(): Promise<{ ok: boolean }>;
  /** M1: stub WAV bytes via TS preview path; later real numpy pipeline. */
  exportWav(projectJson: string): Promise<ExportWavResult & { data?: string }>;
}