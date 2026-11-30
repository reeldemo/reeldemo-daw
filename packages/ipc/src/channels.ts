import type { AiDiff, ActivityEntry, BusConfig, Command } from '@reeldemo/commands';
import type { LicenseGateSnapshot, Project } from '@reeldemo/core';
import type { ImportReport } from '@reeldemo/interop-core';
import type { PythonEngineHealth } from '@reeldemo/python-engine';
import type { JobRecord } from '@reeldemo/commands';

export const IPC_CHANNELS = {
  getProject: 'daw:getProject',
  dispatch: 'daw:dispatch',
  dispatchBatch: 'daw:dispatchBatch',
  undo: 'daw:undo',
  redo: 'daw:redo',
  getPendingAiDiff: 'daw:getPendingAiDiff',
  acceptAiDiff: 'daw:acceptAiDiff',
  applyAiDiffItems: 'daw:applyAiDiffItems',
  discardAiDiffItems: 'daw:discardAiDiffItems',
  rejectAiDiff: 'daw:rejectAiDiff',
  getActivity: 'daw:getActivity',
  runStubAiGeneration: 'daw:runStubAiGeneration',
  runAiGeneration: 'daw:runAiGeneration',
  getAiProviderInfo: 'daw:getAiProviderInfo',
  getConfig: 'daw:getConfig',
  setAiApplyMode: 'daw:setAiApplyMode',
  getLicense: 'daw:getLicense',
  getPythonHealth: 'daw:getPythonHealth',
  createJob: 'daw:createJob',
  getJob: 'daw:getJob',
  cancelJob: 'daw:cancelJob',
  exportProject: 'daw:exportProject',
  exportDawproject: 'daw:exportDawproject',
  saveMixdown: 'daw:saveMixdown',
  saveDawproject: 'daw:saveDawproject',
  renderPlaybackBuffer: 'daw:renderPlaybackBuffer',
  getRenderEngineInfo: 'daw:getRenderEngineInfo',
  importMidiPreview: 'daw:importMidiPreview',
  exportMidi: 'daw:exportMidi',
  saveMidiFile: 'daw:saveMidiFile',
  pickMidiFile: 'daw:pickMidiFile',
  interopPickAndImport: 'interop:pickAndImport',
  interopImportBytes: 'interop:importBytes',
  interopImportPath: 'interop:importPath',
  interopPickAndExport: 'interop:pickAndExport',
  exportStems: 'daw:exportStems',
  exportMixdown: 'daw:exportMixdown',
  saveStemsBundle: 'daw:saveStemsBundle',
} as const;

export interface InteropImportResult {
  pendingAiDiffId: string | null;
  fileName: string;
  reportSummary: string;
  dropped: number;
  warnings: number;
}

export interface SaveMixdownResult {
  saved: boolean;
  filePath?: string;
  fileName?: string;
}

export interface StemFilePayloadIpc {
  fileName: string;
  mimeType: string;
  data: string;
  byteLength: number;
  trackId: string;
  trackName: string;
}

export interface ExportStemsResult {
  files: StemFilePayloadIpc[];
  stub: boolean;
  sampleRate: number;
  frameLength: number;
  skippedMutedTrackIds: string[];
  skippedAudioTrackIds: string[];
  skippedAudioTracks: { trackId: string; trackName: string }[];
}

export interface ExportMixdownResult {
  format: 'wav' | 'flac';
  fileName: string;
  mimeType: string;
  data: string;
  byteLength: number;
  stub: boolean;
  sampleRate: number;
  bitDepth: 16 | 24;
  frameLength: number;
}

export interface SaveStemsBundleResult {
  saved: boolean;
  directory?: string;
  written: string[];
}

export interface RenderPlaybackBufferResult {
  sampleRate: number;
  channels: number;
  frameLength: number;
  pcm: ArrayBuffer;
  stub: boolean;
  engineAvailable: boolean;
}

export interface RenderPlaybackBufferOptions {
  aiDiffIncludeExisting?: boolean;
}

export interface IpcApi {
  getProject(): Promise<Project>;
  dispatch(cmd: Command): Promise<{ project: Project; pendingAiDiff: AiDiff | null }>;
  dispatchBatch(commands: Command[]): Promise<{ project: Project; pendingAiDiff: AiDiff | null }>;
  undo(): Promise<Project | null>;
  redo(): Promise<Project | null>;
  getPendingAiDiff(): Promise<AiDiff | null>;
  acceptAiDiff(): Promise<Project | null>;
  applyAiDiffItems(indices: number[]): Promise<Project | null>;
  discardAiDiffItems(indices: number[]): Promise<Project | null>;
  rejectAiDiff(): Promise<Project | null>;
  getActivity(): Promise<ActivityEntry[]>;
  runStubAiGeneration(prompt: string): Promise<{
    project: Project;
    pendingAiDiff: AiDiff | null;
    blocked: boolean;
  }>;
  runAiGeneration(
    prompt: string,
    options?: {
      selectedTrackId?: string;
      selectedClipId?: string;
      selectionStartBeat?: number;
      selectionEndBeat?: number;
    },
  ): Promise<{ jobId: string; mode: 'client' | 'offline' }>;
  getAiProviderInfo(): Promise<{
    configured: boolean;
    model?: string;
    showMinimaxCredit: boolean;
  }>;
  getConfig(): Promise<BusConfig>;
  setAiApplyMode(mode: BusConfig['aiApplyMode']): Promise<void>;
  getLicense(): Promise<LicenseGateSnapshot & { canUseAiGeneration: boolean; canExport: boolean }>;
  getPythonHealth(): Promise<PythonEngineHealth>;
  createJob(kind: string): Promise<JobRecord>;
  getJob(id: string): Promise<JobRecord | undefined>;
  cancelJob(id: string): Promise<JobRecord | undefined>;
  exportProject(options?: { bitDepth?: 16 | 24 }): Promise<{
    format: 'wav';
    byteLength: number;
    stub: boolean;
    message: string;
    sampleRate?: number;
    bitDepth?: 16 | 24;
    data: string;
  }>;
  exportDawproject(options?: { embedAudio?: boolean }): Promise<{
    format: 'dawproject';
    byteLength: number;
    data: string;
    suggestedFilename: string;
    report: ImportReport;
  }>;
  saveMixdown(payload: {
    dataBase64: string;
    suggestedName: string;
  }): Promise<SaveMixdownResult>;
  saveDawproject(payload: {
    dataBase64: string;
    suggestedName: string;
  }): Promise<SaveMixdownResult>;
  renderPlaybackBuffer(
    options?: RenderPlaybackBufferOptions,
  ): Promise<RenderPlaybackBufferResult>;
  getRenderEngineInfo(): Promise<{
    engineAvailable: boolean;
    stub: boolean;
    mock: boolean;
    backend: string;
    statusMessage: string;
    kind: string;
  }>;
  importMidiPreview(payload: {
    dataBase64: string;
    fileName?: string;
  }): Promise<InteropImportResult>;
  exportMidi(options?: { trackIds?: string[]; smfType?: 0 | 1 }): Promise<{
    format: 'mid';
    byteLength: number;
    smfType: 0 | 1;
    data: string;
  }>;
  pickMidiFile(): Promise<{ dataBase64: string; fileName: string } | null>;
  saveMidiFile(payload: { dataBase64: string; suggestedName: string }): Promise<SaveMixdownResult>;
  interopPickAndImport(): Promise<InteropImportResult | { canceled: true }>;
  interopImportBytes(payload: {
    fileName: string;
    dataBase64: string;
  }): Promise<InteropImportResult>;
  interopImportPath(payload: { filePath: string }): Promise<InteropImportResult>;
  interopPickAndExport(payload: { suggestedName: string }): Promise<
    | { saved: boolean; filePath?: string; fileName?: string }
    | { canceled: true }
  >;
  exportStems(options?: {
    format?: 'wav' | 'flac';
    bitDepth?: 16 | 24;
    tailSeconds?: number;
    includeMidi?: boolean;
  }): Promise<ExportStemsResult>;
  exportMixdown(options?: {
    format?: 'wav' | 'flac';
    bitDepth?: 16 | 24;
    tailSeconds?: number;
  }): Promise<ExportMixdownResult>;
  saveStemsBundle(payload: {
    directoryName?: string;
    files: { fileName: string; dataBase64: string }[];
  }): Promise<SaveStemsBundleResult>;
}