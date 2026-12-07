import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';
import { format } from 'date-fns';
import { Store } from '../../src/main/storage/store';
import { EventService } from '../../src/main/services/events';
import { MediaService } from '../../src/main/services/media';
import { blankDraft } from '../../src/shared/rules';
for (const packaged of [false, true]) test(`registered media renders and full-screen returns to details (${packaged ? 'packaged' : 'development'})`, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-view-'));
  const root = path.join(dir, 'data'); const store = new Store(root); await store.init();
  const file = path.join(dir, 'picture.webp'); await sharp({ create: { width: 320, height: 200, channels: 3, background: '#c35769' } }).webp().toFile(file);
  const media = new MediaService(root); const items = await media.import([file]);
  const draft = { ...blankDraft(format(new Date(), 'yyyy-MM-dd')), title: '图片事件', attachments: items };
  await media.prepare(draft, store.snapshot()); await media.committed(await new EventService(store).save(draft));
  const app = await electron.launch({ ...(packaged ? { executablePath: path.resolve('release/win-unpacked/QuietDiary.exe') } : { args: ['.'] }), env: { ...process.env, DIARY_TEST_DATA: root } });
  try {
    const page = await app.firstWindow();
    await page.getByRole('button', { name: draft.startDate, exact: true }).click(); await page.getByRole('button', { name: '图片事件', exact: true }).click();
    const image = page.getByRole('img', { name: 'picture.webp' });
    await expect(image).toBeVisible(); await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await image.click(); await expect(page.locator('.modal.full')).toBeVisible();
    await expect.poll(() => page.locator('.viewer img').evaluate(el => (el as HTMLImageElement).naturalWidth)).toBe(320);
    await page.keyboard.press('Escape'); await expect(page.locator('.modal.full')).toHaveCount(0); await expect(page.getByRole('dialog').last()).toContainText('图片事件');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
