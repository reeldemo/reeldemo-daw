import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { DawSession } from '@reeldemo/commands';
import { startMcpStdio } from '@reeldemo/mcp';

import { createNativeRenderEngine } from './engine-host.js';
import { registerIpcHandlers } from './ipc-handlers.js';

const isDev = !app.isPackaged;
const runMcp = process.env.REELDEMO_MCP_STDIO === '1';
const smokeMain = process.argv.includes('--reeldemo-smoke');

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

async function createDesktopSession(): Promise<DawSession> {
  const renderEngine = createNativeRenderEngine();
  const session = new DawSession(undefined, { renderEngine });
  await session.connectRenderEngine();
  return session;
}

function installSmokeFailHandlers(): void {
  process.on('unhandledRejection', (reason) => {
    console.error('smoke: unhandled rejection', reason);
    app.exit(1);
  });
  process.on('uncaughtException', (err) => {
    console.error('smoke: uncaught exception', err);
    app.exit(1);
  });
}

async function runSmokeMain(session: DawSession): Promise<void> {
  await createWindow(session);
  const win = mainWindow;
  if (!win) {
    throw new Error('smoke: BrowserWindow not created');
  }
  const hasPreloadApi = await win.webContents.executeJavaScript(
    'Boolean(window.reeldemoDaw && typeof window.reeldemoDaw.getProject === "function")',
    true,
  );
  if (!hasPreloadApi) {
    throw new Error('smoke: preload API (window.reeldemoDaw) missing after did-finish-load');
  }
}

app.whenReady().then(async () => {
  if (smokeMain) {
    installSmokeFailHandlers();
    try {
      const session = await createDesktopSession();
      await runSmokeMain(session);
      app.exit(0);
    } catch (err) {
      console.error('smoke: failed', err);
      app.exit(1);
    }
    return;
  }
  if (runMcp) {
    const session = await createDesktopSession();
    await startMcpStdio(session);
    return;
  }
  const session = await createDesktopSession();
  await createWindow(session);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null && !runMcp) {
    void createDesktopSession().then((session) => createWindow(session));
  }
});