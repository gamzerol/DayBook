import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { dateOnly, dateKey, dateRange, localDateKey } from '../common/dates.js';
import { isScheduled, streak } from './habit.metrics.js';
import type {
  HabitDto,
  HabitDetailsDto,
  HabitLogDto,
  HabitRangeDto,
} from './habit.dto.js';

@Injectable()
export class HabitService {
  constructor(private readonly db: PrismaService) {}
  async list(userId: string, timezone: string, range: HabitRangeDto) {
    const [start, end] = dateRange(range.start, range.end, 93);
    const today = dateOnly(localDateKey(new Date(), timezone));
    const habits = await this.db.habit.findMany({
      where: { userId, archivedAt: null },
      include: { logs: { select: { date: true } } }, // one include query, historical completion needed for exact streak
      orderBy: { createdAt: 'asc' },
    });
    return habits.map(({ logs, ...habit }) => ({
      id: habit.id,
      name: habit.name,
      color: habit.color,
      weekdays: habit.weekdays,
      startDate: dateKey(habit.startDate),
      streak: streak({ ...habit, logs }, today, timezone),
      logs: logs
        .filter((l) => l.date >= start && l.date <= end)
        .map((l) => dateKey(l.date)),
    }));
  }
  async create(userId: string, timezone: string, dto: HabitDto) {
    const habit = await this.db.habit.create({
      data: {
        userId,
        name: dto.name,
        color: dto.color ?? undefined,
        weekdays: dto.weekdays,
        startDate: dateOnly(localDateKey(new Date(), timezone)),
      },
    });
    return { id: habit.id };
  }
  async update(userId: string, id: string, dto: HabitDetailsDto) {
    const result = await this.db.habit.updateMany({
      where: { id, userId, archivedAt: null },
      data: { name: dto.name, color: dto.color ?? undefined },
    });
    if (!result.count) throw new NotFoundException('Habit not found.');
  }
  async archive(userId: string, id: string) {
    const result = await this.db.habit.updateMany({
      where: { id, userId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException('Habit not found.');
  }
  async log(userId: string, timezone: string, id: string, dto: HabitLogDto) {
    const date = dateOnly(dto.date);
    const today = dateOnly(localDateKey(new Date(), timezone));
    if (date > today)
      throw new BadRequestException('Cannot complete a future day.');
    const habit = await this.db.habit.findFirst({
      where: { id, userId, archivedAt: null },
    });
    if (!habit) throw new NotFoundException('Habit not found.');
    if (!isScheduled(habit, date, timezone))
      throw new BadRequestException('Habit is not scheduled for this day.');
    // Composite primary key plus upsert makes retries idempotent.
    if (dto.completed)
      await this.db.habitLog.upsert({
        where: { habitId_date: { habitId: id, date } },
        create: { habitId: id, date },
        update: {},
      });
    else await this.db.habitLog.deleteMany({ where: { habitId: id, date } });
  }
}
