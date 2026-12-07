import { expect, test } from 'vitest';
import { randomUUID } from 'node:crypto';
import { blankDraft, matches, compareEvents, monthDays, search } from '../../src/shared/rules';
import type { DiaryEvent } from '../../src/shared/contracts';
test('10000 events and 500 tags meet calendar/search computation budgets', () => {
  const tags = Array.from({ length: 500 }, () => randomUUID());
  const events: DiaryEvent[] = Array.from({ length: 10000 }, (_, i) => ({ ...blankDraft(`2026-11-${String(i % 28 + 1).padStart(2, '0')}`), id: randomUUID(), title: `事件 ${i}`, tagIds: [tags[i % 500]], updatedAt: '2026-11-28T00:00:00.000Z' }));
  const start = performance.now();
  const cells = monthDays(new Date(2026, 10, 1)).map(day => events.filter(e => matches(e, { startDate: day, endDate: day })).sort(compareEvents));
  const calendarMs = performance.now() - start;
  const queryStart = performance.now();
  const results = search(events, { keyword: '事件', tagIds: tags.slice(0, 10), startDate: '2026-11-01', endDate: '2026-11-30' });
  const searchMs = performance.now() - queryStart;
  expect(cells.flat()).toHaveLength(10000); expect(results).toHaveLength(200);
  expect(calendarMs).toBeLessThan(150); expect(searchMs).toBeLessThan(300);
  console.log(JSON.stringify({ calendarMs, searchMs, count: events.length, tags: tags.length }));
});
