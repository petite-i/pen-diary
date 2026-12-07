import { expect, test } from 'vitest';
import { ganzhi } from '../../src/shared/calendar';
import { monthDays } from '../../src/shared/rules';
test('ganzhi switches at lunar new year, based on displayed first day', () => {
  expect(ganzhi(new Date(2026, 1, 1))).toBe('乙巳年');
  expect(ganzhi(new Date(2026, 2, 1))).toBe('丙午年');
  for (const year of [1900, 2099]) expect(ganzhi(new Date(year, 0, 1))).toMatch(/年$/);
});
test('December grid covers next year and February includes leap day', () => {
  expect(monthDays(new Date(2026, 11, 1))).toContain('2027-01-01');
  expect(monthDays(new Date(2024, 1, 1))).toContain('2024-02-29');
});
