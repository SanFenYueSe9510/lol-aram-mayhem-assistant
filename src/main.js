import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { startServer } from './server.js';

let mainWindow;
let apiPort = Number(process.env.PORT || 3000);

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 470,
    height: 600,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    movable: true,
    skipTaskbar: true,
    backgroundColor: '#0f172a',
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: true,
    },
  });

  const fileUrl = pathToFileURL(path.join(app.getAppPath(), 'src', 'renderer', 'index.html')).href;
  const appUrl = new URL(fileUrl);
  appUrl.searchParams.set('port', String(apiPort));
  mainWindow.loadURL(appUrl.href);
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setOpacity(0.96);
}

async function bootstrap() {
  const result = await startServer(apiPort);
  apiPort = result.port;
  createWindow();
}

app.whenReady().then(() => {
  bootstrap().catch((error) => {
    console.error('Failed to start application:', error instanceof Error ? error.message : error);
    app.quit();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
