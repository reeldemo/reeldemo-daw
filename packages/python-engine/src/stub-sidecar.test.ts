import { createEmptyProject, serializeProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { StubPythonEngineSidecar } from './stub-sidecar.js';

describe('StubPythonEngineSidecar', () => {
  it('exports wav as base64 without Buffer', async () => {
  const sidecar = new StubPythonEngineSidecar();
    const result = await sidecar.exportWav(serializeProject(createEmptyProject()));
    expect(result.data).toBeTruthy();
    expect(() => atob(result.data!)).not.toThrow();
  });
});