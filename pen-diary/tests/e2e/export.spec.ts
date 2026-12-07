import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm, readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { blankDraft } from '../../src/shared/rules';
import { unzipSync, strFromU8 } from 'fflate';
import sharp from 'sharp';
import { Store } from '../../src/main/storage/store';
import { MediaService } from '../../src/main/services/media';
import { EventService } from '../../src/main/services/events';
for (const packaged of [false, true]) test(`desktop Word export handles ranges, save cancellation and output (${packaged ? 'packaged' : 'development'})`, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-word-'));
  const store = new Store(path.join(dir, 'data')); await store.init();
  const media = new MediaService(store.root);
  const image = path.join(dir, 'sample.webp');
  await sharp({ create: { width: 600, height: 260, channels: 3, background: '#247d64' } }).webp().toFile(image);
  const draft = { ...blankDraft('2026-11-28'), title: '导出验收', content: '这是日记正文。\n保留第二行。\n' + '分页验收：记录日常，保留完整内容与自然换行。\n'.repeat(32), tagNames: ['不应导出的标签'], attachments: await media.import([image]) };
  await media.prepare(draft, store.snapshot()); await media.committed(await new EventService(store).save(draft));
  const app = await electron.launch({ ...(packaged ? { executablePath: path.resolve('release/win-unpacked/QuietDiary.exe') } : { args: ['.'] }), env: { ...process.env, DIARY_TEST_DATA: path.join(dir, 'data') } });
  try {
    const page = await app.firstWindow();
    await page.getByRole('button', { name: '导出事件', exact: true }).click();
    await page.getByLabel('开始日期', { exact: true }).fill('2026-11-01'); await page.getByLabel('结束日期', { exact: true }).fill('2026-11-30');
    await app.evaluate(({ dialog }) => { dialog.showSaveDialog = async () => ({ canceled: true, filePath: '' }); });
    await page.getByRole('button', { name: '导出 Word', exact: true }).click(); await expect(page.getByRole('button', { name: '导出 Word', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: '添加日期范围', exact: true }).click(); await expect(page.getByRole('button', { name: '导出 Word', exact: true })).toBeDisabled();
    await page.getByLabel('开始日期', { exact: true }).nth(1).fill('2026-11-28'); await page.getByLabel('结束日期', { exact: true }).nth(1).fill('2026-11-29');
    const output = path.resolve('test-results/word-qa/diary.docx'); await mkdir(path.dirname(output), { recursive: true });
    await app.evaluate(({ dialog }, file) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: file }); }, output);
    await page.getByRole('button', { name: '导出 Word', exact: true }).click(); await expect(page.getByRole('status')).toContainText('导出完成：1 条事件');
    const xml = strFromU8(unzipSync(await readFile(output))['word/document.xml']); expect(xml).toContain('导出验收'); expect(xml).not.toContain('不应导出的标签');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
