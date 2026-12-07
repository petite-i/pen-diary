import { test, expect } from 'vitest';
import { mkdtemp, rm, readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';
import { unzipSync, strFromU8 } from 'fflate';
import { Store } from '../../src/main/storage/store';
import { EventService } from '../../src/main/services/events';
import { MediaService } from '../../src/main/services/media';
import { exportWord, exportRecords } from '../../src/main/services/export';
import { blankDraft } from '../../src/shared/rules';
test('Word embeds four formats, dedupes ranges, excludes tags and maintenance fields', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-export-'));
  try {
    const store = new Store(path.join(dir, 'data')); await store.init(); const media = new MediaService(store.root);
    const files = [];
    for (const format of ['png', 'jpeg', 'gif', 'webp'] as const) { const file = path.join(dir, `image.${format}`); await sharp({ create: { width: 80, height: 50, channels: 3, background: '#247d64' } }).toFormat(format).toFile(file); files.push(file); }
    const attachments = await media.import(files); const draft = { ...blankDraft('2026-11-27'), endDate: '2026-11-29', title: '唯一标题中文', content: '正文第一行\n正文第二行', location: '上海', tagNames: ['SECRET_TAG'], attachments };
    await media.prepare(draft, store.snapshot()); const snapshot = await new EventService(store).save(draft); await media.committed(snapshot);
    const ranges = [{ startDate: '2026-11-28', endDate: '2026-11-28' }, { startDate: '2026-11-27', endDate: '2026-11-29' }];
    expect(exportRecords(snapshot, ranges)).toHaveLength(1);
    const target = path.join(dir, '导出.docx'); expect(await exportWord(snapshot, ranges, media, target)).toEqual({ count: 1, unavailable: 0 });
    const zip = unzipSync(await readFile(target)); const xml = strFromU8(zip['word/document.xml']);
    expect(xml.match(/唯一标题中文/g)).toHaveLength(1); expect(xml).toContain('正文第二行'); expect(xml).toContain('上海');
    expect(xml).not.toContain('SECRET_TAG'); expect(xml).not.toContain(snapshot.events[0].updatedAt); expect(xml).not.toContain('updatedAt');
    const images = Object.entries(zip).filter(([name]) => /^word\/media\/.+\.png$/.test(name));
    expect(images).toHaveLength(4);
    for (const [, image] of images) expect((await sharp(image).metadata()).format).toBe('png');
    expect(strFromU8(zip['word/_rels/document.xml.rels'])).toContain('relationships/image');
    await unlink(path.join(store.root, attachments[0].relativePath)); expect((await exportWord(snapshot, ranges, media, target)).unavailable).toBe(1);
    await expect(exportWord(snapshot, [{ startDate: '2020-01-01', endDate: '2020-01-02' }], media, target)).rejects.toThrow('没有事件');
    expect(unzipSync(await readFile(target))['word/document.xml']).toBeDefined();
    expect(() => exportRecords(snapshot, [])).toThrow(); expect(() => exportRecords(snapshot, [{ startDate: '2026-11-29', endDate: '2026-11-28' }])).toThrow();
  } finally { await rm(dir, { recursive: true, force: true }); }
});
