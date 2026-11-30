import { app, BrowserWindow } from 'electron';
import path from 'node:path';

import { DawSession } from '@reeldemo/commands';
import { startMcpStdio } from '@reeldemo/mcp';

import { registerIpcHandlers } from './ipc-handlers';

const isDev = !app.isPackaged;
const runMcp = process.env.REELDEMO_MCP_STDIO === '1';

let mainWindow: BrowserWindow | null = null;

function rendererUrl(): string {
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    return process.env.VITE_DEV_SERVER_URL;
  }
  const rendererRoot = isDev
    ? path.join(__dirname, '../../app/dist/index.html')
    : path.join(process.resourcesPath, 'renderer/index.html');
  return `file://${rendererRoot}`;
}

async function createWindow(session: DawSession): Promise<void> {
  registerIpcHandlers(session);

  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    backgroundColor: '#0a0a0a',
    title: 'Reeldemo DAW',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    show: false,
  });

  win.once('ready-to-show', () => win.show());
  await win.loadURL(rendererUrl());
  mainWindow = win;
  win.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  const session = new DawSession();
  if (runMcp) {
    await startMcpStdio(session);
    return;
  }
  await createWindow(session);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null && !runMcp) {
    void createWindow(new DawSession());
  }
});