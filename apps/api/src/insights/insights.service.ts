import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { TaskStatus } from '../generated/prisma/enums.js';
import { dateKey, dateOnly, DAY_MS, localDateKey } from '../common/dates.js';
import { habitDay } from '../habits/habit.metrics.js';
import {
  accessibleCalendar,
  eventSelect,
} from '../calendars/calendar.service.js';

type DailyRow = { date: string; tasks: number; plannedMinutes: number };
@Injectable()
export class InsightsService {
  constructor(private readonly db: PrismaService) {}
  async report(userId: string, timezone: string, days = 7) {
    const end = localDateKey(new Date(), timezone);
    const start = dateKey(
      new Date(dateOnly(end).getTime() - (days - 1) * DAY_MS),
    );
    // SQL creates the complete local-day spine; missing observations become 0.
    // Each boundary is converted separately using the named timezone (DST-safe).
    const [rows, habits, status] = await Promise.all([
      this.db.$queryRaw<DailyRow[]>`
        WITH days AS (
          SELECT d::date AS day, (d::timestamp AT TIME ZONE ${timezone}) AS lo,
            ((d::date+1)::timestamp AT TIME ZONE ${timezone}) AS hi
          FROM generate_series(${start}::date, ${end}::date, interval '1 day') AS d
        ), task_daily AS (
          SELECT d.day, count(t.id)::int AS tasks
          FROM days d LEFT JOIN tasks t ON t."userId" = ${userId}
            AND t."completedAt" >= d.lo AND t."completedAt" < d.hi AND t.status = 'DONE'
          GROUP BY d.day
        ), event_daily AS (
          SELECT d.day, COALESCE(sum(EXTRACT(EPOCH FROM
            (LEAST(e."endsAt",d.hi)-GREATEST(e."startsAt",d.lo)))/60) FILTER (WHERE e.id IS NOT NULL),0)::float8 AS minutes
          FROM days d LEFT JOIN events e ON e."startsAt" < d.hi AND e."endsAt" > d.lo
            AND NOT e."allDay" AND EXISTS (SELECT 1 FROM calendars c WHERE c.id=e."calendarId" AND c."ownerId"=${userId})
          GROUP BY d.day
        )
        SELECT to_char(d.day,'YYYY-MM-DD') AS date, t.tasks, round(e.minutes)::int AS "plannedMinutes"
        FROM days d JOIN task_daily t USING(day) JOIN event_daily e USING(day) ORDER BY d.day
      `,
      this.db.habit.findMany({
        where: { userId, startDate: { lte: dateOnly(end) } },
        include: {
          logs: {
            where: { date: { gte: dateOnly(start), lte: dateOnly(end) } },
            select: { date: true },
          },
        },
      }),
      this.db.task.groupBy({
        by: ['status'],
        where: { userId },
        _count: { _all: true },
      }),
    ]);
    const series = rows.map((row) => ({
      ...row,
      ...habitDay(habits, row.date, timezone),
    }));
    const totals = series.reduce(
      (acc, row) => ({
        tasks: acc.tasks + row.tasks,
        plannedMinutes: acc.plannedMinutes + row.plannedMinutes,
        scheduled: acc.scheduled + row.scheduled,
        completed: acc.completed + row.completed,
      }),
      { tasks: 0, plannedMinutes: 0, scheduled: 0, completed: 0 },
    );
    return {
      start,
      end,
      series,
      totals: {
        ...totals,
        habitRate: totals.scheduled
          ? Math.round((totals.completed / totals.scheduled) * 100)
          : null,
      },
      taskStatus: status.map((s) => ({
        status: s.status,
        count: s._count._all,
      })),
    };
  }
  async overview(userId: string, timezone: string) {
    const today = localDateKey(new Date(), timezone);
    const day = dateOnly(today);
    const [counts, tasks, events, habits] = await Promise.all([
      this.db.task.groupBy({
        by: ['status'],
        where: { userId },
        _count: { _all: true },
      }),
      this.db.task.findMany({
        where: {
          userId,
          status: { not: TaskStatus.DONE },
          OR: [{ dueDate: { lte: day } }, { dueDate: null }],
        },
        orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
        take: 8,
        select: {
          id: true,
          title: true,
          priority: true,
          status: true,
          dueDate: true,
        },
      }),
      this.db.event.findMany({
        where: {
          calendar: accessibleCalendar(userId),
          endsAt: { gte: new Date() },
          startsAt: { lt: new Date(Date.now() + 7 * DAY_MS) },
        },
        orderBy: { startsAt: 'asc' },
        take: 8,
        select: {
          ...eventSelect,
          calendar: { select: { name: true, color: true } },
        },
      }),
      this.db.habit.findMany({
        where: { userId, archivedAt: null },
        include: { logs: { where: { date: day }, select: { date: true } } },
      }),
    ]);
    const habitSummary = habitDay(habits, today, timezone);
    return {
      today,
      tasks,
      events,
      habits: habitSummary,
      openTasks: counts
        .filter((c) => c.status !== TaskStatus.DONE)
        .reduce((n, c) => n + c._count._all, 0),
      completedTasks:
        counts.find((c) => c.status === TaskStatus.DONE)?._count._all ?? 0,
    };
  }
}
