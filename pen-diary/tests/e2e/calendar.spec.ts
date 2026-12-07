import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { blankDraft } from '../../src/shared/rules';
test('42 day calendar, jump, full preview and layered return', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-calendar-'));
  const app = await electron.launch({ args: ['.'], env: { ...process.env, DIARY_TEST_DATA: dir } });
  try {
    const page = await app.firstWindow();
    const title = '这是一个需要完整显示而不是截断的非常长的标题'.repeat(6);
    await page.evaluate(async ({ draft, title }) => { for (let i = 0; i < 5; i++) await window.diary.save({ ...draft, title: i === 0 ? '跨月事件' : i === 1 ? title : `事件 ${i}`, startDate: i === 0 ? '2026-10-31' : draft.startDate }); }, { draft: blankDraft('2026-11-28'), title });
    await page.reload();
    await expect(page.locator('.day')).toHaveCount(42);
    await page.getByRole('button', { name: '跳转日期', exact: true }).click();
    await page.getByLabel('跳转日期值').fill('2026-11-28');
    await page.getByRole('button', { name: '跳转', exact: true }).click();
    const day = page.getByRole('button', { name: '2026-11-28', exact: true });
    await expect(day.locator('.day-event')).toHaveCount(3);
    await day.click();
    await expect(page.locator('.event-list button')).toHaveCount(5);
    await page.getByRole('button', { name: title, exact: true }).click();
    await expect(page.getByRole('dialog').last()).toContainText(title);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(page.locator('.event-list button')).toHaveCount(5);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
