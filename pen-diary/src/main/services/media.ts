import { mkdir, readFile, realpath, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { atomicWrite } from '../storage/store';
import { attachmentSchema, type Attachment, type Draft, type Snapshot } from '../../shared/contracts';
export class MediaService {
  private staged = new Map<string, Attachment>();
  constructor(readonly root: string) {}
  private async directory(name: string) {
    const root = await realpath(this.root);
    const base = await realpath(path.join(root, name));
    if (path.dirname(base).toLowerCase() !== root.toLowerCase()) throw new Error('附件目录不可用');
    return base;
  }
  async import(files: string[]): Promise<Attachment[]> {
    await mkdir(path.join(this.root, '.staging'), { recursive: true });
    await this.directory('.staging');
    const imported: Attachment[] = [];
    try {
      for (const file of files) {
        const bytes = await readFile(file);
        const meta = await sharp(bytes).metadata();
        const ext = ({ jpeg: 'jpg', png: 'png', gif: 'gif', webp: 'webp' } as Record<string, string>)[meta.format || ''];
        if (!ext || !meta.width || !meta.height) throw new Error('仅支持 JPG、PNG、GIF、WEBP 图片');
        await sharp(bytes).resize({ width: 256, height: 256, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
        const id = randomUUID();
        const item: Attachment = { id, relativePath: `media/${id}.${ext}`, originalName: path.basename(file), mime: ext === 'jpg' ? 'image/jpeg' : `image/${ext}` as Attachment['mime'], width: meta.width, height: meta.height };
        await atomicWrite(path.join(this.root, '.staging', path.basename(item.relativePath)), bytes);
        this.staged.set(id, item); imported.push(item);
      }
      return imported;
    } catch (e) { await this.discard(imported.map(a => a.id)); throw e; }
  }
  async resolve(item: Attachment, staging = false) {
    attachmentSchema.parse(item);
    const base = await this.directory(staging ? '.staging' : 'media');
    const target = await realpath(path.join(base, path.basename(item.relativePath)));
    if (path.dirname(target).toLowerCase() !== base.toLowerCase()) throw new Error('附件路径不可用');
    return target;
  }
  async bytes(id: string, snapshot: Snapshot, thumbnail = false) {
    const item = snapshot.events.flatMap(e => e.attachments).find(a => a.id === id) || this.staged.get(id);
    if (!item) throw new Error('附件不可用');
    const file = await this.resolve(item, this.staged.has(id));
    const bytes = await readFile(file);
    return thumbnail ? { bytes: await sharp(bytes).resize({ width: 400, height: 300, fit: 'inside', withoutEnlargement: true }).png().toBuffer(), mime: 'image/png' } : { bytes, mime: item.mime };
  }
  async prepare(draft: Draft, snapshot: Snapshot) {
    await this.directory('media');
    const registered = new Map(snapshot.events.flatMap(e => e.attachments).map(a => [a.id, a]));
    for (const item of draft.attachments) {
      const known = this.staged.get(item.id) || registered.get(item.id);
      if (!known || JSON.stringify(known) !== JSON.stringify(item)) throw new Error('附件引用无效');
      if (this.staged.has(item.id)) await atomicWrite(path.join(this.root, item.relativePath), await readFile(await this.resolve(item, true)));
    }
  }
  async discard(ids: string[]) {
    for (const id of ids) {
      const item = this.staged.get(id);
      if (item) { this.staged.delete(id); await unlink(path.join(this.root, '.staging', path.basename(item.relativePath))).catch(() => undefined); }
    }
  }
  async committed(snapshot: Snapshot) {
    await this.directory('media');
    const used = new Set(snapshot.events.flatMap(e => e.attachments).map(a => path.basename(a.relativePath)));
    await this.discard([...this.staged.values()].filter(a => used.has(path.basename(a.relativePath))).map(a => a.id));
    for (const file of await readdir(path.join(this.root, 'media'))) {
      if (/^[\da-f-]+\.(jpg|png|gif|webp)$/.test(file) && !used.has(file)) await unlink(path.join(this.root, 'media', file)).catch(() => undefined);
    }
  }
  async clearStaging() {
    const dir = path.join(this.root, '.staging');
    await mkdir(dir, { recursive: true });
    await this.directory('.staging');
    for (const file of await readdir(dir)) if (/^[\da-f-]+\.(jpg|png|gif|webp)$/.test(file)) await unlink(path.join(dir, file)).catch(() => undefined);
  }
}
