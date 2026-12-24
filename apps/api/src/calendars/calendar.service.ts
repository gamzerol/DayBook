import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { CalendarRole, InvitationStatus } from '../generated/prisma/enums.js';
import { dateOnly, DAY_MS, instantRange } from '../common/dates.js';
import type {
  CalendarDto,
  EventDto,
  EventRangeDto,
  InviteDto,
  RoleDto,
} from './calendar.dto.js';

type Db = Prisma.TransactionClient;
export function accessibleCalendar(
  userId: string,
  edit = false,
): Prisma.CalendarWhereInput {
  return {
    OR: [
      { ownerId: userId },
      {
        members: {
          some: {
            userId,
            status: InvitationStatus.ACCEPTED,
            ...(edit ? { role: CalendarRole.EDITOR } : {}),
          },
        },
      },
    ],
  };
}
export const eventSelect = {
  id: true,
  calendarId: true,
  title: true,
  description: true,
  startsAt: true,
  endsAt: true,
  allDay: true,
  taskId: true,
} satisfies Prisma.EventSelect;

@Injectable()
export class CalendarService {
  constructor(private readonly db: PrismaService) {}

  async personal(userId: string, db: Db = this.db) {
    return db.calendar.upsert({
      where: { id: `personal-${userId}` },
      update: {},
      create: {
        id: `personal-${userId}`,
        ownerId: userId,
        name: 'Personal',
        isPersonal: true,
      },
    });
  }
  async list(userId: string) {
    await this.personal(userId);
    const calendars = await this.db.calendar.findMany({
      where: accessibleCalendar(userId),
      include: { members: { where: { userId }, select: { role: true } } },
      orderBy: [{ isPersonal: 'desc' }, { name: 'asc' }],
    });
    return calendars.map(({ members, ...c }) => ({
      id: c.id,
      name: c.name,
      color: c.color,
      isPersonal: c.isPersonal,
      role: c.ownerId === userId ? 'OWNER' : members[0]?.role,
    }));
  }
  create(userId: string, dto: CalendarDto) {
    return this.db.calendar.create({
      data: { ownerId: userId, name: dto.name, color: dto.color ?? undefined },
      select: { id: true, name: true, color: true, isPersonal: true },
    });
  }
  private async requireOwner(
    userId: string,
    calendarId: string,
    db: Db = this.db,
  ) {
    const calendar = await db.calendar.findFirst({
      where: { id: calendarId, ownerId: userId },
    });
    if (!calendar) throw new NotFoundException('Calendar not found.');
    return calendar;
  }
  private async requireAccess(
    userId: string,
    calendarId: string,
    edit = false,
    db: Db = this.db,
  ) {
    const calendar = await db.calendar.findFirst({
      where: { id: calendarId, ...accessibleCalendar(userId, edit) },
    });
    if (!calendar)
      throw new NotFoundException('Calendar not found or access denied.');
    return calendar;
  }
  async update(userId: string, id: string, dto: CalendarDto) {
    const result = await this.db.calendar.updateMany({
      where: { id, ownerId: userId },
      data: { name: dto.name, color: dto.color ?? undefined },
    });
    if (!result.count) throw new NotFoundException('Calendar not found.');
  }
  async remove(userId: string, id: string) {
    const result = await this.db.calendar.deleteMany({
      where: { id, ownerId: userId, isPersonal: false },
    });
    if (!result.count)
      throw new NotFoundException('Shared calendar not found.');
  }
  async members(userId: string, id: string) {
    await this.requireOwner(userId, id);
    return this.db.calendarMember.findMany({
      where: { calendarId: id },
      select: {
        userId: true,
        role: true,
        status: true,
        user: { select: { email: true, firstName: true, lastName: true } },
      },
    });
  }
  async invite(userId: string, id: string, dto: InviteDto) {
    const calendar = await this.requireOwner(userId, id);
    if (calendar.isPersonal)
      throw new ForbiddenException(
        'Create a shared calendar to invite members.',
      );
    const target = await this.db.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: { id: true },
    });
    if (!target)
      throw new NotFoundException('No DayBook account found for this email.');
    if (target.id === userId)
      throw new BadRequestException('You already own this calendar.');
    try {
      await this.db.calendarMember.create({
        data: { calendarId: id, userId: target.id, role: dto.role },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new ConflictException('Already invited or a member.');
      throw e;
    }
  }
  async changeRole(userId: string, id: string, memberId: string, dto: RoleDto) {
    const result = await this.db.calendarMember.updateMany({
      where: {
        calendarId: id,
        userId: memberId,
        calendar: { ownerId: userId },
      },
      data: { role: dto.role },
    });
    if (!result.count) throw new NotFoundException('Member not found.');
  }
  async removeMember(userId: string, id: string, memberId: string) {
    const result = await this.db.calendarMember.deleteMany({
      where: {
        calendarId: id,
        userId: memberId,
        OR: [{ calendar: { ownerId: userId } }, { userId }],
      },
    });
    if (!result.count) throw new NotFoundException('Membership not found.');
  }
  invitations(userId: string) {
    return this.db.calendarMember.findMany({
      where: { userId, status: InvitationStatus.INVITED },
      select: {
        calendarId: true,
        role: true,
        calendar: {
          select: {
            name: true,
            owner: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });
  }
  async accept(userId: string, id: string) {
    const result = await this.db.calendarMember.updateMany({
      where: { calendarId: id, userId, status: InvitationStatus.INVITED },
      data: { status: InvitationStatus.ACCEPTED },
    });
    if (!result.count) throw new NotFoundException('Invitation not found.');
  }
  async listEvents(userId: string, dto: EventRangeDto) {
    const [start, end] = instantRange(dto.start, dto.end);
    const allDayEnd = dateOnly(dto.end.slice(0, 10));
    // A non-midnight exclusive end still intersects the local calendar date.
    if (!/T00:00(?::00(?:\.0+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(dto.end)) {
      allDayEnd.setTime(allDayEnd.getTime() + DAY_MS);
    }
    return this.db.event.findMany({
      where: {
        calendar: accessibleCalendar(userId),
        OR: [
          { allDay: false, startsAt: { lt: end }, endsAt: { gt: start } },
          {
            allDay: true,
            startsAt: { lt: allDayEnd },
            endsAt: { gt: dateOnly(dto.start.slice(0, 10)) },
          },
        ],
      },
      select: eventSelect,
      orderBy: { startsAt: 'asc' },
      take: 2000,
    });
  }
  private eventData(dto: EventDto) {
    const [startsAt, endsAt] = instantRange(dto.startsAt, dto.endsAt, 31);
    const allDay = dto.allDay ?? false;
    if (
      allDay &&
      [startsAt, endsAt].some(
        (d) => d.toISOString().slice(11) !== '00:00:00.000Z',
      )
    )
      throw new BadRequestException('All-day boundaries must be UTC midnight.');
    return {
      title: dto.title,
      description: dto.description ?? null,
      startsAt,
      endsAt,
      allDay,
    };
  }
  async createEvent(userId: string, calendarId: string, dto: EventDto) {
    const data = this.eventData(dto);
    try {
      return await this.db.$transaction(
        async (tx) => {
          await this.requireAccess(userId, calendarId, true, tx);
          return tx.event.create({
            data: { ...data, calendarId, createdById: userId },
            select: eventSelect,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2034'
      )
        throw new ConflictException('Calendar changed. Please retry.');
      throw e;
    }
  }
  async updateEvent(userId: string, id: string, dto: EventDto) {
    const result = await this.db.event.updateMany({
      where: { id, calendar: accessibleCalendar(userId, true) },
      data: this.eventData(dto),
    });
    if (!result.count)
      throw new NotFoundException('Event not found or access denied.');
  }
  async removeEvent(userId: string, id: string) {
    const result = await this.db.event.deleteMany({
      where: { id, calendar: accessibleCalendar(userId, true) },
    });
    if (!result.count)
      throw new NotFoundException('Event not found or access denied.');
  }
}
