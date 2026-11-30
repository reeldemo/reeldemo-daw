import { contextBridge, ipcRenderer } from 'electron';
import type { IpcApi } from '@reeldemo/ipc';
import { IPC_CHANNELS } from '@reeldemo/ipc';

const api: IpcApi = {
  getProject: () => ipcRenderer.invoke(IPC_CHANNELS.getProject),
  dispatch: (cmd) => ipcRenderer.invoke(IPC_CHANNELS.dispatch, cmd),
  dispatchBatch: (commands) => ipcRenderer.invoke(IPC_CHANNELS.dispatchBatch, commands),
  undo: () => ipcRenderer.invoke(IPC_CHANNELS.undo),
  redo: () => ipcRenderer.invoke(IPC_CHANNELS.redo),
  getPendingAiDiff: () => ipcRenderer.invoke(IPC_CHANNELS.getPendingAiDiff),
  acceptAiDiff: () => ipcRenderer.invoke(IPC_CHANNELS.acceptAiDiff),
  applyAiDiffItems: (indices) => ipcRenderer.invoke(IPC_CHANNELS.applyAiDiffItems, indices),
  discardAiDiffItems: (indices) => ipcRenderer.invoke(IPC_CHANNELS.discardAiDiffItems, indices),
  rejectAiDiff: () => ipcRenderer.invoke(IPC_CHANNELS.rejectAiDiff),
  getActivity: () => ipcRenderer.invoke(IPC_CHANNELS.getActivity),
  runStubAiGeneration: (prompt) => ipcRenderer.invoke(IPC_CHANNELS.runStubAiGeneration, prompt),
  runAiGeneration: (prompt, options) =>
    ipcRenderer.invoke(IPC_CHANNELS.runAiGeneration, prompt, options),
  getAiProviderInfo: () => ipcRenderer.invoke(IPC_CHANNELS.getAiProviderInfo),
  getConfig: () => ipcRenderer.invoke(IPC_CHANNELS.getConfig),
  setAiApplyMode: (mode) => ipcRenderer.invoke(IPC_CHANNELS.setAiApplyMode, mode),
  getLicense: () => ipcRenderer.invoke(IPC_CHANNELS.getLicense),
  getPythonHealth: () => ipcRenderer.invoke(IPC_CHANNELS.getPythonHealth),
  createJob: (kind) => ipcRenderer.invoke(IPC_CHANNELS.createJob, kind),
  getJob: (id) => ipcRenderer.invoke(IPC_CHANNELS.getJob, id),
  cancelJob: (id) => ipcRenderer.invoke(IPC_CHANNELS.cancelJob, id),
  exportProject: (options) => ipcRenderer.invoke(IPC_CHANNELS.exportProject, options),
  exportDawproject: (options) => ipcRenderer.invoke(IPC_CHANNELS.exportDawproject, options),
  saveMixdown: (payload) => ipcRenderer.invoke(IPC_CHANNELS.saveMixdown, payload),
  saveDawproject: (payload) => ipcRenderer.invoke(IPC_CHANNELS.saveDawproject, payload),
  renderPlaybackBuffer: (options) => ipcRenderer.invoke(IPC_CHANNELS.renderPlaybackBuffer, options),
  getRenderEngineInfo: () => ipcRenderer.invoke(IPC_CHANNELS.getRenderEngineInfo),
  importMidiPreview: (payload) => ipcRenderer.invoke(IPC_CHANNELS.importMidiPreview, payload),
  exportMidi: (options) => ipcRenderer.invoke(IPC_CHANNELS.exportMidi, options),
  pickMidiFile: () => ipcRenderer.invoke(IPC_CHANNELS.pickMidiFile),
  saveMidiFile: (payload) => ipcRenderer.invoke(IPC_CHANNELS.saveMidiFile, payload),
  interopPickAndImport: () => ipcRenderer.invoke(IPC_CHANNELS.interopPickAndImport),
  interopImportBytes: (payload) => ipcRenderer.invoke(IPC_CHANNELS.interopImportBytes, payload),
  interopImportPath: (payload) => ipcRenderer.invoke(IPC_CHANNELS.interopImportPath, payload),
  interopPickAndExport: (payload) => ipcRenderer.invoke(IPC_CHANNELS.interopPickAndExport, payload),
  exportStems: (options) => ipcRenderer.invoke(IPC_CHANNELS.exportStems, options),
  exportMixdown: (options) => ipcRenderer.invoke(IPC_CHANNELS.exportMixdown, options),
  saveStemsBundle: (payload) => ipcRenderer.invoke(IPC_CHANNELS.saveStemsBundle, payload),
};

contextBridge.exposeInMainWorld('reeldemoDaw', {
  ...api,
  isElectron: true as const,
});