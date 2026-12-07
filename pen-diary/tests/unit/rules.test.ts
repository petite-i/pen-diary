import { expect, test } from 'vitest';
import { randomUUID } from 'node:crypto';
import { blankDraft, normalizeDraft, matches, compareEvents, monthDays, editDraft, search } from '../../src/shared/rules';
import { dateSchema, type DiaryEvent } from '../../src/shared/contracts';
const base = () => ({ ...blankDraft('2026-11-28'), id: randomUUID(), tagIds: [], updatedAt: new Date().toISOString() }) as DiaryEvent;
test.each([[null, null], ['08:00', null], [null, '09:00'], ['08:', '10:00']])('partial times become all-day %s %s', (startTime, endTime) => {
  expect(normalizeDraft({ ...blankDraft('2026-11-28'), allDay: false, startTime, endTime })).toMatchObject({ allDay: true, startTime: null, endTime: null });
});
test('blank fields, equal times, cross-date allowed, backwards forbidden', () => {
  expect(normalizeDraft(blankDraft('2026-11-28')).title).toBe('');
  const timed = { ...blankDraft('2026-11-28'), allDay: false, startTime: '09:00', endTime: '09:00' };
  expect(normalizeDraft(timed).allDay).toBe(false);
  expect(() => normalizeDraft({ ...timed, endTime: '08:00' })).toThrow('暂无时序之力');
  expect(normalizeDraft({ ...timed, endDate: '2026-11-29', endTime: '08:00' }).allDay).toBe(false);
  expect(() => normalizeDraft({ ...timed, startTime: '25:00' })).toThrow('时间格式无效');
});
test('dates reject overflow and support leap years', () => {
  expect(dateSchema.safeParse('2024-02-29').success).toBe(true);
  for (const date of ['2025-02-29', '2026-04-31', '1899-12-31', '2100-01-01']) expect(dateSchema.safeParse(date).success).toBe(false);
});
test('OR tags, AND categories, inclusive overlap, case insensitive keywords', () => {
  const a = randomUUID(), b = randomUUID();
  const event = { ...base(), title: 'Hello', startDate: '2026-11-25', tagIds: [a] };
  expect(matches(event, { keyword: 'HELLO', tagIds: [b, a], startDate: '2026-11-28', endDate: '2026-11-28' })).toBe(true);
  expect(matches(event, { keyword: 'absent', tagIds: [a] })).toBe(false);
  expect(matches(event, { startDate: '2026-11-29' })).toBe(false);
  expect(() => search([event], { startDate: '2026-12-01', endDate: '2026-11-01' })).toThrow('暂无时序之力');
});
test('all-day before timed; calendar exactly six Monday-start weeks; edit preserves dates', () => {
  const event = base();
  expect(compareEvents(event, { ...event, allDay: false, startTime: '08:00' })).toBeLessThan(0);
  const days = monthDays(new Date(2024, 1, 1));
  expect(days).toHaveLength(42); expect(days[0]).toBe('2024-01-29'); expect(days).toContain('2024-02-29');
  expect(editDraft(event, { schemaVersion: 1, revision: 0, events: [event], tags: [] }).startDate).toBe(event.startDate);
});
