import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, cp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { blankDraft } from '../../src/shared/rules';
test('packaged offline CRUD and whole-folder backup survive move and restore', async () => {
  const base = process.env.DIARY_PORTABLE_ROOT || os.tmpdir();
  const dir = await mkdtemp(path.join(base, '拾日 portable acceptance '));
  const application = path.join(dir, '应用'); const backup = path.join(dir, '备份');
  await mkdir(application); await cp('release/win-unpacked', application, { recursive: true });
  const launch = () => electron.launch({ executablePath: path.join(application, 'QuietDiary.exe'), env: { ...process.env, DIARY_TEST_DATA: '', DIARY_DEV_URL: '' } });
  let app = await launch();
  try {
    let page = await app.firstWindow();
    expect(await page.evaluate(() => window.diary.location())).toBe(path.join(application, 'data'));
    await page.context().setOffline(true);
    const result = await page.evaluate(draft => window.diary.save({ ...draft, title: '便携备份验收', tagNames: ['保留'], content: '关闭后备份，移动后恢复' }), blankDraft('2026-11-28'));
    expect(result.ok).toBe(true);
    const saved = await page.evaluate(() => window.diary.snapshot()); expect(saved.ok).toBe(true);
    await app.close(); await cp(application, backup, { recursive: true });
    app = await launch(); page = await app.firstWindow();
    const current = await page.evaluate(() => window.diary.snapshot());
    expect(current).toEqual(saved);
    if (!current.ok) throw new Error('snapshot failed');
    expect((await page.evaluate(id => window.diary.deleteEvent(id), current.value.events[0].id)).ok).toBe(true);
    await app.close();
    const data = path.resolve(application, 'data'); expect(data.startsWith(path.resolve(dir) + path.sep)).toBe(true);
    await rm(data, { recursive: true }); await cp(path.join(backup, 'data'), data, { recursive: true });
    app = await launch(); page = await app.firstWindow(); expect(await page.evaluate(() => window.diary.snapshot())).toEqual(saved);
    await expect(page.locator('main h2')).toHaveText('日历');
  } finally { await app.close().catch(() => undefined); const relative = path.relative(path.resolve(base), path.resolve(dir)); expect(relative.length > 0 && !relative.startsWith('..') && !path.isAbsolute(relative)).toBe(true); await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});
