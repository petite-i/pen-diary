import { app, BrowserWindow, ipcMain, shell, dialog, protocol } from 'electron';
import path from 'node:path';
import { mkdir, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dataPath } from './paths';
import { Store } from './storage/store';
import { EventService } from './services/events';
import { ZodError } from 'zod';
import type { Result } from '../shared/contracts';
import { draftSchema } from '../shared/contracts';
import { MediaService } from './services/media';
import { z } from 'zod';
import { exportRecords } from './services/export';
import { Worker } from 'node:worker_threads';
protocol.registerSchemesAsPrivileged([{ scheme: 'diary', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const root = process.env.DIARY_TEST_DATA || dataPath(app.isPackaged, process.execPath, app.getAppPath());
let window: BrowserWindow | undefined;
let dirty = false;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { window?.show(); window?.focus(); });
  app.whenReady().then(async () => {
    await mkdir(root, { recursive: true });
    await access(root, constants.W_OK);
    const store = new Store(root); await store.init();
    const events = new EventService(store);
    const media = new MediaService(root);
    await media.committed(store.snapshot());
    await media.clearStaging();
    protocol.handle('diary', async request => {
      try {
        const url = new URL(request.url);
        if (url.hostname !== 'media' || !/^\/[\da-f-]+$/.test(url.pathname)) return new Response(null, { status: 403 });
        const item = await media.bytes(url.pathname.slice(1), store.snapshot(), url.searchParams.get('thumb') === '1');
        return new Response(new Uint8Array(item.bytes), { headers: { 'Content-Type': item.mime, 'Cache-Control': 'no-store' } });
      } catch { return new Response(null, { status: 404 }); }
    });
    const handle = <T>(channel: string, operation: (...args: never[]) => Promise<T> | T) => ipcMain.handle(channel, async (_event, ...args): Promise<Result<T>> => {
      try { return { ok: true, value: await operation(...args as never[]) }; }
      catch (error) { return { ok: false, error: { code: error instanceof ZodError ? 'VALIDATION' : 'OPERATION', message: error instanceof ZodError ? '数据格式无效，请检查输入' : error instanceof Error ? error.message : '操作失败', retryable: false } }; }
    });
    handle('data:snapshot', () => store.snapshot());
    let mutations: Promise<unknown> = Promise.resolve();
    let exporting = false;
    const mutate = <T>(operation: () => Promise<T>): Promise<T> => { const task = mutations.then(operation); mutations = task.catch(() => undefined); return task; };
    handle('events:save', input => mutate(async () => { const draft = draftSchema.parse(input); await media.prepare(draft, store.snapshot()); const next = await events.save(draft); if (!exporting) await media.committed(next).catch(() => undefined); return next; }));
    handle('events:delete', id => mutate(async () => { const next = await events.delete(id); if (!exporting) await media.committed(next).catch(() => undefined); return next; }));
    handle('media:select', async () => { const result = await dialog.showOpenDialog(window!, { properties: ['openFile', 'multiSelections'], filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'] }] }); return result.canceled ? [] : media.import(result.filePaths); });
    handle('media:discard', async ids => { await media.discard(z.array(z.string().uuid()).parse(ids)); });
    handle('export:word', async ranges => {
      if (exporting) throw new Error('正在导出，请稍候');
      exporting = true;
      try {
        const snapshot = store.snapshot();
        if (!exportRecords(snapshot, ranges).length) throw new Error('所选日期范围内没有事件');
        const result = await dialog.showSaveDialog(window!, { defaultPath: '日记事件.docx', filters: [{ name: 'Word 文档', extensions: ['docx'] }] });
        if (result.canceled || !result.filePath) return null;
        const destination = result.filePath.toLowerCase().endsWith('.docx') ? result.filePath : `${result.filePath}.docx`;
        return await new Promise<{ count: number; unavailable: number }>((resolve, reject) => {
          const worker = new Worker(path.join(__dirname, 'export-worker.cjs'), { workerData: { snapshot, ranges, root, destination } });
          worker.once('message', result => { if (result.ok) resolve(result.value); else reject(new Error('导出失败，请检查保存位置或文件是否被占用')); });
          worker.once('error', () => reject(new Error('导出进程异常')));
          worker.once('exit', code => { if (code !== 0) reject(new Error('导出进程异常退出')); });
        });
      } finally { exporting = false; await mutate(async () => { if (!store.needsRecovery) await media.committed(store.snapshot()); }).catch(() => undefined); }
    });
    handle('tags:update', input => events.updateTag(input));
    handle('tags:delete', id => events.deleteTag(id));
    ipcMain.handle('app:location', () => root);
    ipcMain.handle('app:open', () => shell.openPath(root));
    ipcMain.on('app:dirty', (_event, value) => { dirty = value === true; });
    window = new BrowserWindow({ width: 1280, height: 860, minWidth: 960, minHeight: 640, webPreferences: { preload: path.join(__dirname, '../preload/index.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    window.setMenu(null);
    window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    if (app.isPackaged || !process.env.DIARY_DEV_URL) window.webContents.session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_details, callback) => callback({ cancel: true }));
    window.on('close', event => {
      if (dirty && window) {
        const answer = dialog.showMessageBoxSync(window, { type: 'question', message: '放弃未保存的更改？', buttons: ['继续编辑', '放弃并退出'], defaultId: 0, cancelId: 0 });
        if (answer === 0) event.preventDefault();
      }
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', event => event.preventDefault());
    if (process.env.DIARY_DEV_URL && !app.isPackaged) await window.loadURL(process.env.DIARY_DEV_URL);
    else await window.loadFile(path.join(__dirname, '../renderer/index.html'));
  }).catch(() => {
    dialog.showErrorBox('无法打开数据目录', `请将应用移动到可写文件夹后重试。数据目录：${root}。若目录已有数据，请保留原文件并在关闭应用后从备份恢复。`);
    app.quit();
  });
  app.on('window-all-closed', () => app.quit());
}
