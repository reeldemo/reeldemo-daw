import {
  renderProjectWavStub,
  type PlayOptions,
  type ProjectRenderEngine,
  type RenderResult,
} from '@reeldemo/audio';
import type { Project } from '@reeldemo/core';

function wavToRenderResult(wav: Uint8Array, format: 'int16' | 'float32'): RenderResult {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const sampleRate = view.getUint32(24, true);
  const channels = view.getUint16(22, true);
  const pcm16 = new Int16Array(
    wav.buffer,
    wav.byteOffset + 44,
    (wav.byteLength - 44) / 2,
  );
  if (format === 'int16') {
    return { sampleRate, channels, format: 'int16', samples: pcm16 };
  }
  const floats = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    floats[i] = pcm16[i]! / 32_767;
  }
  return { sampleRate, channels, format: 'float32', samples: floats };
}

/** Web preview path when no native engine process is available. */
export class StubRenderEngine implements ProjectRenderEngine {
  readonly kind = 'stub-render';

  async connect(): Promise<void> {
    /* no-op */
  }

  async disconnect(): Promise<void> {
    await this.stop();
  }

  async playProject(_project: Project, _options?: PlayOptions): Promise<void> {
    void _project;
    void _options;
    /* offline only */
  }

  async stop(): Promise<void> {
    /* no-op */
  }

  isStubRender(): boolean {
    return true;
  }

  isMockRender(): boolean {
    return false;
  }

  async renderProjectOffline(
    project: Project,
    format: 'int16' | 'float32' = 'int16',
  ): Promise<RenderResult> {
    const wav = renderProjectWavStub(project);
    return wavToRenderResult(wav, format);
  }
}