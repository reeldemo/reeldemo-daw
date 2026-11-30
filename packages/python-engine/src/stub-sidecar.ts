import { renderProjectWavStub } from '@reeldemo/audio';
import { parseProject, type Project } from '@reeldemo/core';

import type { ExportWavResult, PythonEngineHealth, PythonEngineSidecar } from './types.js';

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

  async exportWav(projectJson: string): Promise<ExportWavResult & { data?: string }> {
    const project = parseProject(projectJson) as Project;
    const wav = renderProjectWavStub(project);
    const data = Buffer.from(wav).toString('base64');
    return {
      format: 'wav',
      byteLength: wav.byteLength,
      stub: true,
      message: 'Stub WAV via preview renderer (Python pipeline not bundled).',
      data,
    };
  }
}