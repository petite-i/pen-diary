import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm, cp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
test('desktop starts offline with isolated renderer and working navigation', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-smoke-'));
  const app = await electron.launch({ args: ['.'], env: { ...process.env, DIARY_TEST_DATA: dir, DIARY_DEV_URL: '' } });
  try {
    const page = await app.firstWindow();
    await expect(page.locator('main h2')).toHaveText('日历');
    await page.getByRole('button', { name: 'Tag 管理', exact: true }).click();
    await expect(page.locator('main h2')).toHaveText('Tag 管理');
    expect(await page.evaluate(() => typeof (window as unknown as { require?: unknown }).require)).toBe('undefined');
    expect(await page.evaluate(() => window.diary.location())).toBe(dir);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
test('packaged app moved outside source keeps data beside executable', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), '拾日 portable '));
  await cp('release/win-unpacked', dir, { recursive: true });
  const app = await electron.launch({ executablePath: path.join(dir, 'QuietDiary.exe'), env: { ...process.env, DIARY_TEST_DATA: '', DIARY_DEV_URL: '' } });
  try {
    const page = await app.firstWindow();
    await expect(page.locator('main h2')).toHaveText('日历');
    expect(await page.evaluate(() => window.diary.location())).toBe(path.join(dir, 'data'));
  } finally { await app.close(); await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});
