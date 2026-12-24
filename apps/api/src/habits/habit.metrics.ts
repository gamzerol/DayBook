import { DAY_MS, dateKey, dateOnly, localDateKey } from '../common/dates.js';
type HabitSnapshot = {
  startDate: Date;
  archivedAt: Date | null;
  weekdays: number[];
  logs: { date: Date }[];
};
export function isScheduled(
  habit: Omit<HabitSnapshot, 'logs'>,
  day: Date,
  timezone: string,
) {
  return (
    day >= habit.startDate &&
    habit.weekdays.includes(day.getUTCDay()) &&
    (!habit.archivedAt ||
      dateKey(day) <= localDateKey(habit.archivedAt, timezone))
  );
}
export function streak(habit: HabitSnapshot, today: Date, timezone: string) {
  const completed = new Set(habit.logs.map((log) => dateKey(log.date)));
  let count = 0;
  // Today's unfinished habit should not break yesterday's streak prematurely.
  for (
    let day = today.getTime();
    day >= habit.startDate.getTime();
    day -= DAY_MS
  ) {
    const current = new Date(day);
    if (!isScheduled(habit, current, timezone)) continue;
    if (!completed.has(dateKey(current))) {
      if (day === today.getTime()) continue;
      break;
    }
    count++;
  }
  return count;
}
export function habitDay(
  habits: HabitSnapshot[],
  key: string,
  timezone: string,
) {
  const day = dateOnly(key);
  const scheduled = habits.filter((h) => isScheduled(h, day, timezone));
  return {
    scheduled: scheduled.length,
    completed: scheduled.filter((h) =>
      h.logs.some((l) => dateKey(l.date) === key),
    ).length,
  };
}
