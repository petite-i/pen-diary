import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
test('offline renderer sends no HTTP requests and second launch exits without a second window', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-isolation-'));
  let requests = 0; const server = createServer((_request, response) => { requests++; response.end('network'); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('server address missing');
  const app = await electron.launch({ args: ['.'], env: { ...process.env, DIARY_TEST_DATA: dir } });
  try {
    const page = await app.firstWindow();
    const blocked = await page.evaluate(async url => { try { await fetch(url); return false; } catch { return true; } }, `http://127.0.0.1:${address.port}/`);
    expect(blocked).toBe(true); expect(requests).toBe(0);
    const second = spawn(path.resolve('node_modules/electron/dist/electron.exe'), ['.'], { env: { ...process.env, DIARY_TEST_DATA: dir }, stdio: 'pipe' });
    const result = await new Promise<number | null>((resolve, reject) => { second.once('error', reject); second.once('exit', resolve); });
    expect(result).toBe(0); expect(app.windows()).toHaveLength(1); await expect(page.locator('main h2')).toHaveText('日历');
  } finally { await app.close(); await new Promise<void>(resolve => server.close(() => resolve())); await rm(dir, { recursive: true, force: true }); }
});
