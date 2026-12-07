import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { blankDraft } from '../../src/shared/rules';
test('combined OR search and tag management leave body intact', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-search-'));
  const app = await electron.launch({ args: ['.'], env: { ...process.env, DIARY_TEST_DATA: dir } });
  try {
    const page = await app.firstWindow();
    await page.evaluate(async draft => {
      await window.diary.save({ ...draft, title: 'Alpha', content: 'Travel 正文不变', tagNames: ['Travel'] });
      await window.diary.save({ ...draft, title: 'Beta', tagNames: ['Home'] });
      await window.diary.save({ ...draft, title: 'Gamma', tagNames: [] });
    }, blankDraft('2026-11-28'));
    await page.reload(); await page.getByRole('button', { name: '事件检索', exact: true }).click();
    await expect(page.locator('.event-card')).toHaveCount(3);
    await page.getByRole('checkbox', { name: 'Travel', exact: true }).check(); await expect(page.locator('.event-card')).toHaveCount(1);
    await page.getByRole('checkbox', { name: 'Home', exact: true }).check(); await expect(page.locator('.event-card')).toHaveCount(2);
    await page.getByLabel('关键词', { exact: true }).fill('ALPHA'); await expect(page.locator('.event-card')).toHaveCount(1);
    await page.locator('.event-card').click(); await page.keyboard.press('Escape'); await expect(page.getByLabel('关键词', { exact: true })).toHaveValue('ALPHA');
    await page.getByLabel('开始日期', { exact: true }).fill('2026-11-29'); await expect(page.locator('.event-card')).toHaveCount(0);
    await page.getByRole('button', { name: '重置', exact: true }).click(); await expect(page.locator('.event-card')).toHaveCount(3);
    await page.getByRole('button', { name: 'Tag 管理', exact: true }).click();
    await page.getByLabel('Travel 名称', { exact: true }).fill('Journey');
    await page.getByLabel('Travel 颜色', { exact: true }).fill('#112233');
    await page.getByRole('button', { name: '保存 Travel', exact: true }).click();
    await expect(page.getByLabel('Journey 名称', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '删除 Journey', exact: true }).click(); await page.getByRole('button', { name: '删除 Tag', exact: true }).click();
    await expect(page.locator('.tag-row')).toHaveCount(1);
    await page.getByRole('button', { name: '事件检索', exact: true }).click(); await page.getByLabel('关键词', { exact: true }).fill('Travel');
    await expect(page.locator('.event-card')).toHaveCount(1); await expect(page.locator('.event-card')).toContainText('Travel 正文不变');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
