import { BadRequestException } from '@nestjs/common';

export const DAY_MS = 86_400_000;

export function dateOnly(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new BadRequestException('Use YYYY-MM-DD.');
  const date = new Date(value + 'T00:00:00.000Z');
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    throw new BadRequestException('Invalid date.');
  return date;
}

export function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function localDateKey(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function dateRange(
  start: string,
  end: string,
  maxDays = 93,
): [Date, Date] {
  const from = dateOnly(start);
  const to = dateOnly(end);
  if (to < from || to.getTime() - from.getTime() >= maxDays * DAY_MS)
    throw new BadRequestException('Invalid or too large date range.');
  return [from, to];
}

export function instant(value: string): Date {
  if (!/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value))
    throw new BadRequestException('Include a time zone offset.');
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()))
    throw new BadRequestException('Invalid timestamp.');
  return date;
}

export function instantRange(
  start: string,
  end: string,
  maxDays = 93,
): [Date, Date] {
  const from = instant(start);
  const to = instant(end);
  if (to <= from || to.getTime() - from.getTime() > maxDays * DAY_MS)
    throw new BadRequestException(
      'End must be after start, within the allowed range.',
    );
  return [from, to];
}
