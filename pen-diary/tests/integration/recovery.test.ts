import { test, expect } from 'vitest';
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, cp, readFile, writeFile, symlink, mkdir, unlink, rmdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { Store } from '../../src/main/storage/store';
import { EventService } from '../../src/main/services/events';
import { MediaService } from '../../src/main/services/media';
import { blankDraft } from '../../src/shared/rules';
import { atomicWrite } from '../../src/main/storage/store';
test('hard process exit at every transaction boundary recovers consistent state', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-hard-crash-'));
  try {
    const child = path.join(dir, 'crash.cjs');
    await build({ entryPoints: ['tests/fixtures/crash-child.ts'], outfile: child, bundle: true, platform: 'node', format: 'cjs' });
    for (const step of ['intent', 'events', 'tags']) {
      const root = path.join(dir, step); const initial = new Store(root); await initial.init(); await new EventService(initial).save({ ...blankDraft('2026-11-27'), title: 'Previously acknowledged' });
      const code = await new Promise<number | null>((resolve, reject) => { const process = spawn(globalThis.process.execPath, [child, root, step], { stdio: 'pipe' }); process.on('error', reject); process.on('exit', resolve); });
      expect(code).toBe(73);
      const restarted = new Store(root); await restarted.init(); const snapshot = restarted.snapshot();
      expect(snapshot.events.map(e => e.title)).toContain('Previously acknowledged'); expect(snapshot.events.map(e => e.title)).toContain('Forced exit');
      expect(snapshot.tags).toHaveLength(1); expect(snapshot.events.find(e => e.title === 'Forced exit')!.tagIds).toEqual([snapshot.tags[0].id]);
    }
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('closed-folder backup and data replacement restore exact snapshot', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-backup-'));
  try {
    const root = path.join(dir, '应用 空格', 'data'); const store = new Store(root); await store.init(); const service = new EventService(store);
    await service.save({ ...blankDraft('2026-11-28'), title: 'Backup state', tagNames: ['Keep'] }); const saved = store.snapshot();
    await cp(path.dirname(root), path.join(dir, '备份'), { recursive: true });
    await service.delete(saved.events[0].id);
    const resolved = path.resolve(root); expect(resolved.startsWith(path.resolve(dir) + path.sep)).toBe(true);
    await rm(resolved, { recursive: true }); await cp(path.join(dir, '备份', 'data'), root, { recursive: true });
    const restored = new Store(root); await restored.init(); expect(restored.snapshot()).toEqual(saved);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('atomic replacement failure preserves old bytes, directory junction escape rejected', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-security-'));
  try {
    const file = path.join(dir, 'old.json'); await writeFile(file, 'original');
    await expect(atomicWrite(path.join(file, 'invalid'), 'new')).rejects.toThrow(); expect(await readFile(file, 'utf8')).toBe('original');
    const root = path.join(dir, 'data'); const store = new Store(root); await store.init(); const outside = path.join(dir, 'outside'); await mkdir(outside);
    const id = '11111111-1111-4111-8111-111111111111'; await writeFile(path.join(outside, `${id}.png`), 'private');
    await rmdir(path.join(root, 'media')); await symlink(outside, path.join(root, 'media'), 'junction');
    await expect(new MediaService(root).resolve({ id, relativePath: `media/${id}.png`, originalName: 'outside.png', mime: 'image/png', width: 1, height: 1 })).rejects.toThrow('目录不可用');
    await unlink(path.join(root, 'media'));
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('Windows file sharing violation preserves acknowledged data and recovers pending commit', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-lock-'));
  try {
    const store = new Store(dir); await store.init(); const service = new EventService(store);
    await service.save({ ...blankDraft('2026-11-28'), title: 'Original' });
    const file = path.join(dir, 'events.json'); const before = await readFile(file, 'utf8');
    const locker = spawn('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'RemoteSigned', '-File', path.resolve('tests/fixtures/lock-file.ps1'), '-File', file], { stdio: 'pipe' });
    let diagnostic = ''; locker.stderr.on('data', chunk => { diagnostic += chunk.toString(); });
    const exited = new Promise<number | null>(resolve => locker.on('exit', resolve));
    await new Promise<void>((resolve, reject) => { locker.stdout.on('data', chunk => { if (chunk.toString().includes('locked')) resolve(); }); locker.on('error', reject); locker.on('exit', () => reject(new Error(`lock not acquired: ${diagnostic}`))); });
    try {
      await expect(service.save({ ...blankDraft('2026-11-29'), title: 'Pending' })).rejects.toThrow();
      await expect(service.save(blankDraft('2026-11-30'))).rejects.toThrow('待恢复');
    } finally { locker.stdin.end('\n'); expect(await exited).toBe(0); }
    expect(await readFile(file, 'utf8')).toBe(before);
    const recovered = new Store(dir); await recovered.init(); expect(recovered.snapshot().events.map(e => e.title)).toEqual(['Original', 'Pending']);
  } finally { await rm(dir, { recursive: true, force: true }); }
}, 15000);
