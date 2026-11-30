import { access } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';

import type { Project } from '@reeldemo/core';
import {
  renderProjectWavStub,
  type PlayOptions,
  type ProjectRenderEngine,
  type RenderResult,
} from '@reeldemo/audio';
import {
  encodeRenderRequest,
  MessageType,
  projectToRenderRequest,
  type DecodedMessage,
} from '@reeldemo/engine-protocol';

import {
  classifyBinaryPath,
  describeNativeBackend,
  isMockEngineScript,
  resolveNativeEngineConfig,
  type NativeEngineBackend,
  type NativeEngineConfig,
} from './config.js';
import { renderRequestViaFileMode } from './file-render.js';
import { EngineSupervisor } from './supervisor.js';

function wavToRenderResult(wav: Uint8Array, format: 'int16' | 'float32'): RenderResult {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const sampleRate = view.getUint32(24, true);
  const channels = view.getUint16(22, true);
  const dataOffset = 44;
  const pcm16 = new Int16Array(
    wav.buffer,
    wav.byteOffset + dataOffset,
    (wav.byteLength - dataOffset) / 2,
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

function pcmToRenderResult(
  sampleRate: number,
  channels: number,
  pcm16: Int16Array,
  format: 'int16' | 'float32',
): RenderResult {
  if (format === 'int16') {
    return { sampleRate, channels, format: 'int16', samples: pcm16 };
  }
  const floats = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    floats[i] = pcm16[i]! / 32_767;
  }
  return { sampleRate, channels, format: 'float32', samples: floats };
}

type RenderCollector = {
  collected: DecodedMessage[];
  resolve: (messages: DecodedMessage[]) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export class NativeRenderEngine implements ProjectRenderEngine {
  readonly kind = 'native-render';
  private supervisor: EngineSupervisor | null = null;
  private readonly config: NativeEngineConfig;
  private renderCollector: RenderCollector | null = null;
  private backend: NativeEngineBackend = 'wav-stub';
  private activeBinaryPath = '';

  constructor(configOverrides?: Partial<NativeEngineConfig>) {
    this.config = resolveNativeEngineConfig(configOverrides);
  }

  getNativeBackend(): NativeEngineBackend {
    return this.backend;
  }

  getEngineStatusMessage(): string {
    return describeNativeBackend(this.backend);
  }

  private async resolveBinary(): Promise<string | null> {
    const candidates = [
      this.config.binaryPath,
      process.env.REELDEMO_ENGINE_BINARY?.trim() ?? '',
    ].filter(Boolean);
    for (const candidate of candidates) {
      try {
        const mode = isMockEngineScript(candidate) ? fsConstants.R_OK : fsConstants.X_OK;
        await access(candidate, mode);
        return candidate;
      } catch {
        /* try next */
      }
    }
    return null;
  }

  private async refreshBackend(): Promise<void> {
    const binary = await this.resolveBinary();
    if (!binary) {
      this.backend = 'wav-stub';
      this.activeBinaryPath = '';
      return;
    }
    this.activeBinaryPath = binary;
    this.backend = classifyBinaryPath(binary) ?? 'wav-stub';
  }

  async connect(): Promise<void> {
    await this.refreshBackend();
    if (this.backend !== 'mock-stdio') {
      return;
    }
    this.supervisor = new EngineSupervisor(this.activeBinaryPath, this.config, {
      onStdout: (messages) => this.dispatchMessages(messages),
    });
    await this.supervisor.start();
  }

  isStubRender(): boolean {
    return this.backend === 'wav-stub';
  }

  isMockRender(): boolean {
    return this.backend === 'mock-stdio';
  }

  async disconnect(): Promise<void> {
    await this.stop();
    if (this.supervisor) {
      await this.supervisor.stop();
      this.supervisor = null;
    }
  }

  async playProject(project: Project, options?: PlayOptions): Promise<void> {
    void project;
    void options;
    /* Offline native engine: realtime playback uses Web Audio in the renderer. */
  }

  async stop(): Promise<void> {
    if (this.renderCollector) {
      clearTimeout(this.renderCollector.timer);
      this.renderCollector.reject(new Error('render cancelled'));
      this.renderCollector = null;
    }
  }

  async renderProjectOffline(
    project: Project,
    format: 'int16' | 'float32' = 'int16',
  ): Promise<RenderResult> {
    await this.refreshBackend();
    if (this.backend === 'wav-stub') {
      const wav = renderProjectWavStub(project);
      return wavToRenderResult(wav, format);
    }

    const request = projectToRenderRequest(project);

    if (this.backend === 'native-file') {
      const { sampleRate, channels, pcm16 } = await renderRequestViaFileMode(
        this.activeBinaryPath,
        this.config,
        request,
      );
      return pcmToRenderResult(sampleRate, channels, pcm16, format);
    }

    if (!this.supervisor?.isRunning) {
      await this.connect();
    }
    if (!this.supervisor?.isRunning) {
      const wav = renderProjectWavStub(project);
      return wavToRenderResult(wav, format);
    }

    const messagesPromise = this.waitForRenderMessages();
    this.supervisor.writeFrame(encodeRenderRequest(request));
    const all = await messagesPromise;
    return this.assembleRenderResult(all, request.sampleRate, format);
  }

  private dispatchMessages(messages: DecodedMessage[]): void {
    if (!this.renderCollector) return;
    const renderMessages = messages.filter(
      (m) =>
        m.type === MessageType.RenderChunk ||
        m.type === MessageType.RenderDone ||
        m.type === MessageType.Error,
    );
    if (renderMessages.length === 0) return;
    this.renderCollector.collected.push(...renderMessages);
    this.finishRenderIfReady(this.renderCollector);
  }

  private waitForRenderMessages(seed: DecodedMessage[] = []): Promise<DecodedMessage[]> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.renderCollector = null;
        reject(new Error('native render timed out'));
      }, this.config.renderTimeoutMs);
      const collector: RenderCollector = {
        collected: [...seed],
        resolve,
        reject,
        timer,
      };
      this.renderCollector = collector;
      this.finishRenderIfReady(collector);
    });
  }

  private finishRenderIfReady(collector: RenderCollector): void {
    const failed = collector.collected.find((m) => m.type === MessageType.Error);
    if (failed?.type === MessageType.Error) {
      clearTimeout(collector.timer);
      this.renderCollector = null;
      collector.reject(new Error(failed.error.message));
      return;
    }
    const done = collector.collected.some((m) => m.type === MessageType.RenderDone);
    if (done) {
      clearTimeout(collector.timer);
      this.renderCollector = null;
      collector.resolve([...collector.collected]);
    }
  }

  private assembleRenderResult(
    messages: DecodedMessage[],
    sampleRate: number,
    format: 'int16' | 'float32',
  ): RenderResult {
    const chunks = messages.filter(
      (m): m is Extract<DecodedMessage, { type: typeof MessageType.RenderChunk }> =>
        m.type === MessageType.RenderChunk,
    );
    const done = messages.find((m) => m.type === MessageType.RenderDone);
    const channels = done?.type === MessageType.RenderDone ? done.done.channels : 2;
    const totalSamples =
      done?.type === MessageType.RenderDone ? done.done.totalSamples : 0;
    const pcm = new Int16Array(totalSamples * channels);
    for (const chunk of chunks) {
      const offset = chunk.chunk.offsetSamples * channels;
      pcm.set(chunk.chunk.pcm16, offset);
    }
    return pcmToRenderResult(sampleRate, channels, pcm, format);
  }
}