import { afterEach, expect, test } from 'vitest';
import { mkdtemp, readFile, rm, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { Store, type CommitStep } from '../../src/main/storage/store';
import { EventService } from '../../src/main/services/events';
import { blankDraft } from '../../src/shared/rules';
const dirs: string[] = [];
async function setup() { const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-store-')); dirs.push(dir); const store = new Store(dir); await store.init(); return { dir, store, service: new EventService(store) }; }
afterEach(async () => { for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true }); });
test('CRUD survives restart; tags dedupe and delete without changing body', async () => {
  const { dir, store, service } = await setup();
  let state = await service.save({ ...blankDraft('2026-11-28'), content: 'Travel text stays', tagNames: ['Travel', 'travel', 'Home'] });
  expect(state.tags).toHaveLength(2); expect(state.events[0].tagIds).toHaveLength(2);
  expect(state.tags[0].color).not.toBe(state.tags[1].color);
  await service.updateTag({ ...state.tags[0], name: 'Journey', color: '#112233' });
  await expect(service.updateTag({ ...state.tags[0], name: 'Home' })).rejects.toThrow('已存在');
  await service.deleteTag(state.tags[0].id);
  const restarted = new Store(dir); await restarted.init();
  state = restarted.snapshot(); expect(state.events[0].content).toBe('Travel text stays'); expect(state.events[0].tagIds).toHaveLength(1);
  await new EventService(restarted).delete(state.events[0].id);
  const final = new Store(dir); await final.init(); expect(final.snapshot().events).toHaveLength(0);
  expect(store.snapshot().revision).toBeGreaterThan(0);
});
test.each<CommitStep>(['intent', 'events', 'tags'])('crash at %s replays transaction and blocks writes until restart', async step => {
  const { dir } = await setup();
  const crashing = new Store(dir, point => { if (point === step) throw new Error('injected crash'); }); await crashing.init();
  const service = new EventService(crashing);
  await expect(service.save({ ...blankDraft('2026-11-28'), tagNames: ['Recovery'] })).rejects.toThrow('injected');
  expect(crashing.needsRecovery).toBe(true);
  await expect(service.save(blankDraft('2026-11-29'))).rejects.toThrow('待恢复');
  const recovered = new Store(dir); await recovered.init();
  expect(recovered.needsRecovery).toBe(false);
  expect(recovered.snapshot().events).toHaveLength(1); expect(recovered.snapshot().tags).toHaveLength(1);
  expect(recovered.snapshot().events[0].tagIds).toEqual([recovered.snapshot().tags[0].id]);
  const second = new Store(dir); await second.init(); expect(second.snapshot()).toEqual(recovered.snapshot());
});
test('serial concurrent writes do not lose events', async () => {
  const { store, service } = await setup(); await Promise.all(Array.from({ length: 20 }, () => service.save(blankDraft('2026-11-28'))));
  expect(store.snapshot().events).toHaveLength(20);
});
test('corrupt and partially missing data are never overwritten', async () => {
  const { dir } = await setup(); const file = path.join(dir, 'events.json');
  await writeFile(file, 'broken'); await expect(new Store(dir).init()).rejects.toThrow(); expect(await readFile(file, 'utf8')).toBe('broken');
  await unlink(file); await expect(new Store(dir).init()).rejects.toThrow('不完整');
});
test('unknown schema and revision mismatch fail safely', async () => {
  const { dir } = await setup(); const file = path.join(dir, 'events.json');
  await writeFile(file, JSON.stringify({ schemaVersion: 99, revision: 0, items: [] })); await expect(new Store(dir).init()).rejects.toThrow();
  await writeFile(file, JSON.stringify({ schemaVersion: 1, revision: 99, items: [] })); await expect(new Store(dir).init()).rejects.toThrow('版本不一致');
});
