import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
test('window sizes and 100/125/150/200 percent zoom have no horizontal overflow', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-layout-'));
  const app = await electron.launch({ args: ['.'], env: { ...process.env, DIARY_TEST_DATA: dir } });
  try {
    const page = await app.firstWindow();
    await mkdir('test-results/layout', { recursive: true });
    for (const width of [1280, 960]) for (const zoom of [1, 1.25, 1.5, 2]) {
      await app.evaluate(({ BrowserWindow }, { width, zoom }) => { const window = BrowserWindow.getAllWindows()[0]; window.setSize(width, 860); window.webContents.setZoomFactor(zoom); }, { width, zoom });
      await page.waitForTimeout(180);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
      const grid = await page.locator('.calendar-grid').boundingBox();
      expect(grid!.x).toBeGreaterThanOrEqual(0); expect(grid!.x + grid!.width).toBeLessThanOrEqual(viewport.width + 1);
      await expect(page.locator('.day')).toHaveCount(42);
      const png = await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64'));
      await writeFile(`test-results/layout/calendar-${width}-${zoom}.png`, Buffer.from(png, 'base64'));
    }
    for (const name of ['事件检索', 'Tag 管理', '导出事件']) { await page.getByRole('button', { name, exact: true }).click(); expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); }
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
