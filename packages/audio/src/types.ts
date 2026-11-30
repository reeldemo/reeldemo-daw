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