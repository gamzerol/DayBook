import { describe, it, expect } from 'vitest';
import { dateOnly } from '../common/dates.js';
import { streak, habitDay } from './habit.metrics.js';
describe('Habit metrics', () => {
  const habit = {
    startDate: dateOnly('2026-12-21'),
    weekdays: [1, 3, 5],
    archivedAt: null,
    logs: [{ date: dateOnly('2026-12-21') }, { date: dateOnly('2026-12-23') }],
  };
  it('skips rest days and does not break streak before current day ends', () => {
    expect(streak(habit, dateOnly('2026-12-25'), 'UTC')).toBe(2);
    expect(streak(habit, dateOnly('2026-12-26'), 'UTC')).toBe(0);
  });
  it('does not count unscheduled days', () =>
    expect(habitDay([habit], '2026-12-22', 'UTC')).toEqual({
      scheduled: 0,
      completed: 0,
    }));
});
