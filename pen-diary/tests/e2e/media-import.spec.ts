import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';
import { format } from 'date-fns';
test('native image selection saves after restart; cancelling import removes staging only', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-import-'));
  const root = path.join(dir, 'data'); const file = path.join(dir, 'image.png');
  await sharp({ create: { width: 90, height: 60, channels: 3, background: '#ba5363' } }).png().toFile(file);
  const app = await electron.launch({ args: ['.'], env: { ...process.env, DIARY_TEST_DATA: root } });
  try {
    const page = await app.firstWindow();
    await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, file);
    await page.getByRole('button', { name: format(new Date(), 'yyyy-MM-dd'), exact: true }).click(); await page.getByRole('button', { name: '新建事件', exact: true }).click();
    await page.getByRole('button', { name: '添加图片', exact: true }).click(); await expect(page.getByRole('img', { name: 'image.png' })).toBeVisible();
    await page.getByRole('button', { name: '取消', exact: true }).click(); await page.getByRole('button', { name: '放弃更改', exact: true }).click();
    await expect.poll(async () => (await readdir(path.join(root, '.staging'))).length).toBe(0);
    await page.getByRole('button', { name: '新建事件', exact: true }).click(); await page.getByRole('button', { name: '添加图片', exact: true }).click(); await expect(page.getByRole('img', { name: 'image.png' })).toBeVisible();
    await page.getByRole('button', { name: '保存', exact: true }).click(); await expect(page.locator('.event-list button')).toHaveCount(1);
    await page.reload(); const snapshot = await page.evaluate(() => window.diary.snapshot()); expect(snapshot.ok && snapshot.value.events[0].attachments).toHaveLength(1);
    expect(await readdir(path.join(root, 'media'))).toHaveLength(1);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
