import { test, expect } from 'vitest';
import { mkdtemp, rm, writeFile, cp, unlink, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';
import { MediaService } from '../../src/main/services/media';
import { Store } from '../../src/main/storage/store';
import { EventService } from '../../src/main/services/events';
import { blankDraft } from '../../src/shared/rules';
test('four formats, relative portability, thumbnails, missing media, shared references and cleanup', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-media-'));
  try {
    const store = new Store(path.join(dir, 'data')); await store.init();
    const media = new MediaService(store.root);
    const files = [];
    for (const format of ['jpeg', 'png', 'gif', 'webp'] as const) { const file = path.join(dir, `same.${format}`); await sharp({ create: { width: 60, height: 40, channels: 3, background: '#e56c83' } }).toFormat(format).toFile(file); files.push(file); }
    const attachments = await media.import(files);
    expect(attachments).toHaveLength(4); expect(new Set(attachments.map(a => a.id)).size).toBe(4);
    const draft = { ...blankDraft('2026-11-28'), attachments };
    await media.prepare(draft, store.snapshot());
    const service = new EventService(store); let snapshot = await service.save(draft); await media.committed(snapshot);
    for (const item of attachments) { expect((await media.bytes(item.id, snapshot)).mime).toBe(item.mime); expect((await sharp((await media.bytes(item.id, snapshot, true)).bytes).metadata()).format).toBe('png'); }
    await cp(store.root, path.join(dir, '移动 data'), { recursive: true });
    const movedStore = new Store(path.join(dir, '移动 data')); await movedStore.init(); const moved = new MediaService(movedStore.root);
    expect((await moved.bytes(attachments[0].id, movedStore.snapshot())).bytes.length).toBeGreaterThan(0);
    await unlink(path.join(movedStore.root, attachments[0].relativePath));
    await expect(moved.bytes(attachments[0].id, movedStore.snapshot())).rejects.toThrow(); expect(movedStore.snapshot().events).toHaveLength(1);
    snapshot = await service.save(draft); await media.committed(snapshot);
    snapshot = await service.delete(snapshot.events[0].id); await media.committed(snapshot); expect(await readdir(path.join(store.root, 'media'))).toHaveLength(4);
    snapshot = await service.delete(snapshot.events[0].id); await media.committed(snapshot); expect(await readdir(path.join(store.root, 'media'))).toHaveLength(0);
    const cancel = await media.import([files[0]]); await media.discard(cancel.map(a => a.id)); await expect(media.bytes(cancel[0].id, snapshot)).rejects.toThrow('不可用');
    await writeFile(path.join(dir, 'fake.png'), 'not an image'); await expect(media.import([path.join(dir, 'fake.png')])).rejects.toThrow();
    await expect(media.resolve({ ...attachments[0], relativePath: '../outside.png' })).rejects.toThrow();
    await expect(media.prepare(draft, snapshot)).rejects.toThrow('引用无效');
  } finally { await rm(dir, { recursive: true, force: true }); }
});
