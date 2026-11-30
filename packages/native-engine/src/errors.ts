import type { EngineError } from '@reeldemo/engine-protocol';

export type EngineFileRenderFailureKind =
  | 'binary_missing'
  | 'spawn_failed'
  | 'timeout'
  | 'process_exit'
  | 'error_frame'
  | 'empty_output'
  | 'malformed_output';

export class EngineFileRenderError extends Error {
  readonly kind: EngineFileRenderFailureKind;
  readonly exitCode: number | null;
  readonly engineError?: EngineError;

  constructor(
    message: string,
    kind: EngineFileRenderFailureKind,
    options?: { exitCode?: number | null; engineError?: EngineError; cause?: unknown },
  ) {
    super(message, { cause: options?.cause });
    this.name = 'EngineFileRenderError';
    this.kind = kind;
    this.exitCode = options?.exitCode ?? null;
    this.engineError = options?.engineError;
  }
}

const EXIT_CODE_HINTS: Record<number, string> = {
  2: 'failed to open request file',
  3: 'empty render request',
  4: 'decode/render failure',
  5: 'invalid output path',
  6: 'protocol error',
  7: 'oversized frame',
  8: 'failed to write output',
};

export function describeEngineExitCode(code: number): string {
  return EXIT_CODE_HINTS[code] ?? `engine exited with code ${code}`;
}