import type { Project } from '@reeldemo/core';

export interface AudioEngine {
  readonly kind: string;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  playProject(project: Project, options?: PlayOptions): Promise<void>;
  stop(): Promise<void>;
}

export interface PlayOptions {
  loop?: boolean;
  startBeat?: number;
  endBeat?: number;
}

export type RenderBufferFormat = 'int16' | 'float32';

export interface RenderResult {
  sampleRate: number;
  channels: number;
  format: RenderBufferFormat;
  samples: Int16Array | Float32Array;
}

/** Offline engines that render a full mix buffer (native audio engine or stub fallback). */
export interface ProjectRenderEngine extends AudioEngine {
  renderProjectOffline(
    project: Project,
    format?: RenderBufferFormat,
  ): Promise<RenderResult>;
  /** True when the offline path uses the TS stub instead of a native binary. */
  isStubRender(): boolean;
  /** True when playback uses the Node mock script instead of the li binary. */
  isMockRender(): boolean;
}