import { ipcMain } from 'electron';
import type { Command } from '@reeldemo/commands';
import { DawSession } from '@reeldemo/commands';
import { IPC_CHANNELS } from '@reeldemo/ipc';

const AI_ACTOR = {
  kind: 'ai' as const,
  id: 'reeldemo-ai',
  displayName: 'AI',
};

export function registerIpcHandlers(session: DawSession): void {
  ipcMain.handle(IPC_CHANNELS.getProject, () => session.getProject());

  ipcMain.handle(IPC_CHANNELS.dispatch, (_e, cmd: Command) => {
    session.dispatch(cmd);
    return {
      project: session.getProject(),
      pendingAiDiff: session.getPendingAiDiff(),
    };
  });

  ipcMain.handle(IPC_CHANNELS.dispatchBatch, (_e, commands: Command[]) => {
    session.dispatchBatch(commands);
    return {
      project: session.getProject(),
      pendingAiDiff: session.getPendingAiDiff(),
    };
  });

  ipcMain.handle(IPC_CHANNELS.undo, () => session.undo());
  ipcMain.handle(IPC_CHANNELS.redo, () => session.redo());
  ipcMain.handle(IPC_CHANNELS.getPendingAiDiff, () => session.getPendingAiDiff());
  ipcMain.handle(IPC_CHANNELS.acceptAiDiff, () => session.acceptAiDiff());
  ipcMain.handle(IPC_CHANNELS.applyAiDiffItems, (_e, indices: number[]) =>
    session.applyAiDiffItems(indices),
  );
  ipcMain.handle(IPC_CHANNELS.discardAiDiffItems, (_e, indices: number[]) =>
    session.discardAiDiffItems(indices),
  );
  ipcMain.handle(IPC_CHANNELS.rejectAiDiff, () => session.rejectAiDiff());
  ipcMain.handle(IPC_CHANNELS.getActivity, () => session.getActivity());
  ipcMain.handle(IPC_CHANNELS.getConfig, () => session.getConfig());
  ipcMain.handle(IPC_CHANNELS.setAiApplyMode, (_e, mode) => {
    session.setAiApplyMode(mode);
  });

  ipcMain.handle(IPC_CHANNELS.runStubAiGeneration, (_e, prompt: string) => {
    const result = session.runStubAiGeneration(prompt, AI_ACTOR);
    return {
      project: session.getProject(),
      pendingAiDiff: session.getPendingAiDiff(),
      blocked: result.blocked ?? false,
    };
  });

  ipcMain.handle(IPC_CHANNELS.getLicense, () => {
    const snap = session.license.snapshot();
    return {
      ...snap,
      canUseAiGeneration: session.license.canUseAiGeneration(),
      canExport: session.license.canExport(),
    };
  });

  ipcMain.handle(IPC_CHANNELS.getPythonHealth, () => session.pythonEngine.getHealth());
  ipcMain.handle(IPC_CHANNELS.createJob, (_e, kind: string) => session.createJob(kind));
  ipcMain.handle(IPC_CHANNELS.getJob, (_e, id: string) => session.getJob(id));
  ipcMain.handle(IPC_CHANNELS.cancelJob, (_e, id: string) => session.cancelJob(id));
  ipcMain.handle(IPC_CHANNELS.exportProject, () => session.exportProject());
}