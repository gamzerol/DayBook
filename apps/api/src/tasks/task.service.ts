import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { TaskStatus } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';
import { dateOnly } from '../common/dates.js';
import type { TaskDto, TaskQueryDto } from './task.dto.js';

const taskSelect = {
  id: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.TaskSelect;

@Injectable()
export class TaskService {
  constructor(private readonly db: PrismaService) {}
  async list(userId: string, query: TaskQueryDto) {
    const page = query.page ?? 1;
    const pageSize = 30;
    const where: Prisma.TaskWhereInput = {
      userId,
      status: query.status ?? undefined,
      priority: query.priority ?? undefined,
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' } }
        : {}),
    };
    const [items, total] = await this.db.$transaction([
      this.db.task.findMany({
        where,
        select: taskSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.task.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
  create(userId: string, dto: TaskDto) {
    const status = dto.status ?? TaskStatus.TODO;
    return this.db.task.create({
      data: {
        userId,
        title: dto.title,
        description: dto.description ?? null,
        priority: dto.priority ?? undefined,
        status,
        dueDate: dto.dueDate ? dateOnly(dto.dueDate) : null,
        completedAt: status === TaskStatus.DONE ? new Date() : null,
      },
      select: taskSelect,
    });
  }
  async update(userId: string, id: string, dto: TaskDto) {
    return this.db.$transaction(async (tx) => {
      const current = await tx.task.findFirst({
        where: { id, userId },
        select: { status: true, completedAt: true },
      });
      if (!current) throw new NotFoundException('Task not found.');
      const status = dto.status ?? current.status;
      return tx.task.update({
        where: { id, userId },
        data: {
          title: dto.title,
          description: dto.description ?? null,
          priority: dto.priority ?? undefined,
          dueDate: dto.dueDate ? dateOnly(dto.dueDate) : null,
          status,
          completedAt:
            status === TaskStatus.DONE
              ? (current.completedAt ?? new Date())
              : null,
        },
        select: taskSelect,
      });
    });
  }
  async setStatus(userId: string, id: string, status: TaskStatus) {
    // A single conditional UPDATE keeps the first completion timestamp, even on concurrent retries.
    if (status === TaskStatus.DONE) {
      await this.db.task.updateMany({
        where: { id, userId, status: { not: TaskStatus.DONE } },
        data: { status, completedAt: new Date() },
      });
    } else {
      await this.db.task.updateMany({
        where: { id, userId },
        data: { status, completedAt: null },
      });
    }
    const task = await this.db.task.findFirst({
      where: { id, userId },
      select: taskSelect,
    });
    if (!task) throw new NotFoundException('Task not found.');
    return task;
  }
  async remove(userId: string, id: string) {
    const result = await this.db.task.deleteMany({ where: { id, userId } });
    if (!result.count) throw new NotFoundException('Task not found.');
  }
}
