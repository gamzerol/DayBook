import { BadRequestException, ConflictException } from '@nestjs/common';
import { instantRange } from '../common/dates.js';
import type { PlanBlockDto } from './planner.dto.js';
export type Interval = { startsAt: Date; endsAt: Date };
export function overlaps(a: Interval, b: Interval) {
  return a.startsAt < b.endsAt && a.endsAt > b.startsAt;
}
export function validateBlocks(
  blocks: PlanBlockDto[],
  start: Date,
  end: Date,
  taskIds: Set<string>,
  busy: Interval[],
) {
  if (!Array.isArray(blocks) || blocks.length < 1 || blocks.length > 12)
    throw new BadRequestException('Choose 1–12 plan blocks.');
  const seen = new Set<string>();
  const parsed = blocks
    .map((b) => {
      if (
        typeof b?.taskId !== 'string' ||
        !taskIds.has(b.taskId) ||
        seen.has(b.taskId)
      )
        throw new BadRequestException('Unknown or duplicate task.');
      seen.add(b.taskId);
      if (typeof b.startsAt !== 'string' || typeof b.endsAt !== 'string')
        throw new BadRequestException('Invalid block timestamps.');
      const [startsAt, endsAt] = instantRange(b.startsAt, b.endsAt, 1);
      const duration = (endsAt.getTime() - startsAt.getTime()) / 60000;
      if (startsAt < start || endsAt > end || duration < 15 || duration > 240)
        throw new BadRequestException(
          'Blocks must fit the selected window and last 15–240 minutes.',
        );
      return { taskId: b.taskId, startsAt, endsAt };
    })
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  for (let i = 0; i < parsed.length; i++) {
    if (
      (i > 0 && overlaps(parsed[i - 1], parsed[i])) ||
      busy.some((e) => overlaps(parsed[i], e))
    )
      throw new ConflictException(
        'Plan overlaps busy time. Choose another window or regenerate.',
      );
  }
  return parsed;
}
