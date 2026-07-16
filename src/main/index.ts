import { app, BrowserWindow, Menu } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import log from 'electron-log/main';

log.initialize();
log.transports.file.maxSize = 5 * 1024 * 1024;
log.transports.file.level = 'info';
log.transports.console.level = 'debug';

console.log = (...args) => log.info(...args);
console.error = (...args) => log.error(...args);
console.warn = (...args) => log.warn(...args);

import './database.js';
import './ipc-handlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    show: false,
    backgroundColor: '#f5f7fa',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: process.env.NODE_ENV === 'development',
    },
    title: 'DAJHO - Sistema de Gestión',
    icon: path.join(__dirname, '../../icon/DAJHO-WHITE.ico'),
  });

  Menu.setApplicationMenu(null);
  mainWindow.setMenuBarVisibility(false);
  mainWindow.setAutoHideMenuBar(true);

  mainWindow.webContents.on('before-input-event', (event, input) => {
    const isDevToolsShortcut =
      input.key === 'F12' ||
      (input.control && input.shift && ['I', 'J', 'C'].includes(input.key.toUpperCase()));
    if (isDevToolsShortcut) event.preventDefault();
  });

  mainWindow.webContents.on('context-menu', (e) => e.preventDefault());

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'))
      .catch(() => {
        const { dialog } = require('electron');
        dialog.showErrorBox('Error de carga',
          'No se encontró el archivo renderer/index.html. Ejecuta "pnpm build:renderer" primero.');
      });
  }

  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Forzar checkpoint WAL al cerrar para asegurar datos en disco
app.on('before-quit', async () => {
  try {
    const { db } = await import('./database.js');
    db.pragma('wal_checkpoint(TRUNCATE)');
    console.log('WAL checkpoint realizado — datos asegurados en disco');
  } catch {}
});

process.on('uncaughtException', (error) => console.error('Error no capturado:', error));
process.on('unhandledRejection', (reason) => console.error('Promesa rechazada:', reason));
