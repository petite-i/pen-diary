import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { format } from 'date-fns';
import { Store } from '../../src/main/storage/store';
import { blankDraft } from '../../src/shared/rules';
test('10000 records render month switch under 150ms and search under 300ms', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'diary-perf-'));
  const store = new Store(dir); await store.init();
  const date = format(new Date(), 'yyyy-MM');
  await store.transaction(state => {
    state.tags = Array.from({ length: 500 }, (_, i) => ({ id: randomUUID(), name: `Tag ${i}`, color: '#247d64' }));
    state.events = Array.from({ length: 10000 }, (_, i) => { const { tagNames: _names, ...draft } = blankDraft(`${date}-${String(i % 28 + 1).padStart(2, '0')}`); void _names; return { ...draft, id: randomUUID(), title: `事件 ${i}`, tagIds: [state.tags[i % 500].id], updatedAt: new Date().toISOString() }; });
  });
  const start = performance.now();
  const app = await electron.launch({ args: ['.'], env: { ...process.env, DIARY_TEST_DATA: dir } });
  try {
    const page = await app.firstWindow(); await expect(page.locator('.day.has-events').first()).toBeVisible();
    const startupMs = performance.now() - start;
    const calendarMs = await page.evaluate(async () => { const start = performance.now(); (document.querySelector('button[title="下个月"]') as HTMLButtonElement).click(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - start; });
    expect(calendarMs).toBeLessThan(150);
    const populatedCalendarMs = await page.evaluate(async () => { const start = performance.now(); (document.querySelector('button[title="上个月"]') as HTMLButtonElement).click(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - start; });
    expect(populatedCalendarMs).toBeLessThan(150);
    const searchMs = await page.evaluate(async () => { const start = performance.now(); [...document.querySelectorAll('nav button')].find(b => b.textContent === '事件检索')!.dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - start; });
    expect(searchMs).toBeLessThan(300); await expect(page.locator('.event-card')).toHaveCount(50);
    console.log(JSON.stringify({ startupMs, calendarMs, populatedCalendarMs, searchMs }));
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
