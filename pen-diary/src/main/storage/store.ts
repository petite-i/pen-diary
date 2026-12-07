import { mkdir, open, readFile, rename, unlink, access } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { eventSchema, tagSchema, snapshotSchema, type Snapshot } from '../../shared/contracts';
import { normalizeDraft, editDraft } from '../../shared/rules';
const eventFile = z.object({ schemaVersion: z.literal(1), revision: z.number().int().nonnegative(), items: z.array(eventSchema) }).strict();
const tagFile = z.object({ schemaVersion: z.literal(1), revision: z.number().int().nonnegative(), items: z.array(tagSchema) }).strict();
export async function atomicWrite(file: string, data: string | Uint8Array) {
  const temp = `${file}.${randomUUID()}.tmp`;
  const handle = await open(temp, 'wx');
  try { await handle.writeFile(data); await handle.sync(); } finally { await handle.close(); }
  try {
    for (let attempt = 0; ; attempt++) {
      try { await rename(temp, file); break; }
      catch (error) {
        if (attempt >= 4 || !['EPERM', 'EBUSY', 'EACCES'].includes((error as NodeJS.ErrnoException).code || '')) throw error;
        await new Promise(resolve => setTimeout(resolve, 40 * (attempt + 1)));
      }
    }
  } finally { await unlink(temp).catch(() => undefined); }
}
async function exists(file: string) { try { await access(file); return true; } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false; throw e; } }
function validate(input: unknown): Snapshot {
  const snapshot = snapshotSchema.parse(input);
  const tagIds = new Set(snapshot.tags.map(t => t.id));
  if (tagIds.size !== snapshot.tags.length || new Set(snapshot.events.map(e => e.id)).size !== snapshot.events.length || new Set(snapshot.tags.map(t => t.name.toLowerCase())).size !== snapshot.tags.length) throw new Error('重复的数据标识');
  for (const event of snapshot.events) {
    if (event.tagIds.some(id => !tagIds.has(id))) throw new Error('Tag 关联无效');
    const normalized = normalizeDraft(editDraft(event, snapshot));
    if (normalized.allDay !== event.allDay || normalized.startTime !== event.startTime || normalized.endTime !== event.endTime) throw new Error('存储的时间格式无效');
  }
  return snapshot;
}
export type CommitStep = 'intent' | 'events' | 'tags';
export class Store {
  private state: Snapshot = { schemaVersion: 1, revision: 0, events: [], tags: [] };
  private queue: Promise<unknown> = Promise.resolve();
  private blocked = false;
  constructor(readonly root: string, private fault?: (step: CommitStep) => void) {}
  private file(name: string) { return path.join(this.root, name); }
  async init() {
    await mkdir(this.root, { recursive: true });
    await mkdir(this.file('media'), { recursive: true });
    const pending = this.file('.pending-transaction.json');
    if (await exists(pending)) { const target = validate(JSON.parse(await readFile(pending, 'utf8'))); await this.writeFiles(target); await unlink(pending); }
    const hasEvents = await exists(this.file('events.json'));
    const hasTags = await exists(this.file('tags.json'));
    if (hasEvents !== hasTags) throw new Error('数据文件不完整，请关闭应用并从备份恢复');
    if (!hasEvents) await this.commit(this.state);
    else {
      const events = eventFile.parse(JSON.parse(await readFile(this.file('events.json'), 'utf8')));
      const tags = tagFile.parse(JSON.parse(await readFile(this.file('tags.json'), 'utf8')));
      if (events.revision !== tags.revision) throw new Error('数据版本不一致，请从备份恢复');
      this.state = validate({ schemaVersion: 1, revision: events.revision, events: events.items, tags: tags.items });
    }
    const probe = this.file(`.${randomUUID()}.probe`);
    await atomicWrite(probe, ''); await unlink(probe);
    this.blocked = false;
  }
  snapshot() { return structuredClone(this.state); }
  get needsRecovery() { return this.blocked; }
  transaction(change: (state: Snapshot) => void | Promise<void>) {
    const task = this.queue.then(async () => {
      if (this.blocked) throw new Error('提交待恢复，请重启应用，勿继续写入');
      const next = this.snapshot();
      await change(next); next.revision++;
      await this.commit(validate(next));
      return this.snapshot();
    });
    this.queue = task.catch(() => undefined);
    return task;
  }
  private async writeFiles(next: Snapshot) {
    await atomicWrite(this.file('events.json'), JSON.stringify({ schemaVersion: 1, revision: next.revision, items: next.events }));
    this.fault?.('events');
    await atomicWrite(this.file('tags.json'), JSON.stringify({ schemaVersion: 1, revision: next.revision, items: next.tags }));
    this.fault?.('tags');
  }
  private async commit(next: Snapshot) {
    let intent = false;
    try {
      await atomicWrite(this.file('.pending-transaction.json'), JSON.stringify(next)); intent = true;
      this.fault?.('intent');
      await this.writeFiles(next);
      await unlink(this.file('.pending-transaction.json'));
      this.state = structuredClone(next);
    } catch (error) { if (intent) this.blocked = true; throw error; }
  }
}
