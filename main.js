'use strict';
const { app, BrowserWindow, dialog } = require('electron');

let mainWindow;
let localServer;
const childWindows = new Set();

function openInApp(url, parent = mainWindow) {
  let parsed;
  try { parsed = new URL(url); } catch (_) { return; }
  if (parsed.protocol !== 'https:') return;
  const child = new BrowserWindow({
    width: 1200, height: 850, minWidth: 800, minHeight: 600,
    parent: parent && !parent.isDestroyed() ? parent : undefined,
    autoHideMenuBar: true, backgroundColor: '#f4f6f9', title: 'المساعد الذكي',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  childWindows.add(child);
  child.on('closed', () => childWindows.delete(child));
  child.webContents.setWindowOpenHandler(({ url: target }) => {
    openInApp(target, child);
    return { action: 'deny' };
  });
  child.webContents.on('will-navigate', (event, target) => {
    try { if (new URL(target).protocol !== 'https:') event.preventDefault(); }
    catch (_) { event.preventDefault(); }
  });
  child.loadURL(parsed.href).catch(() => { if (!child.isDestroyed()) child.close(); });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1024, minHeight: 700, show: false,
    autoHideMenuBar: true, title: 'نظام إدارة السجاد والمراتب', backgroundColor: '#f4f6f9',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openInApp(url);
    return { action: 'deny' };
  });
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.loadURL('http://127.0.0.1:3000').catch(async err => {
    await dialog.showMessageBox({
      type: 'error', title: 'تعذر تشغيل البرنامج',
      message: 'لم يتمكن البرنامج من فتح واجهته المحلية.', detail: String(err)
    });
    app.quit();
  });
}

app.whenReady().then(() => {
  process.env.ERP_ELECTRON = '1';
  localServer = require('./server.js');
  if (localServer.listening) createWindow();
  else localServer.once('listening', createWindow);
  localServer.once('error', err => {
    dialog.showErrorBox('خطأ في قاعدة البيانات المحلية', String(err));
    app.quit();
  });
});
app.on('window-all-closed', () => {
  if (localServer?.listening) localServer.close();
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && localServer?.listening) createWindow();
});
