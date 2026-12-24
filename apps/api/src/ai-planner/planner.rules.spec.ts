import { describe, it, expect } from 'vitest';
import { validateBlocks } from './planner.rules.js';
const start = new Date('2026-12-24T09:00:00Z'),
  end = new Date('2026-12-24T18:00:00Z');
const first = {
  taskId: 'a',
  startsAt: '2026-12-24T10:00:00Z',
  endsAt: '2026-12-24T11:00:00Z',
};
describe('Plan validation', () => {
  it('allows adjacent blocks and rejects invented tasks', () => {
    expect(
      validateBlocks(
        [
          first,
          {
            taskId: 'b',
            startsAt: first.endsAt,
            endsAt: '2026-12-24T12:00:00Z',
          },
        ],
        start,
        end,
        new Set(['a', 'b']),
        [],
      ),
    ).toHaveLength(2);
    expect(() => validateBlocks([first], start, end, new Set(), [])).toThrow();
  });
  it('rejects existing busy intervals and duplicate task IDs', () => {
    expect(() =>
      validateBlocks([first], start, end, new Set(['a']), [
        { startsAt: new Date(first.startsAt), endsAt: new Date(first.endsAt) },
      ]),
    ).toThrow();
    expect(() =>
      validateBlocks([first, first], start, end, new Set(['a']), []),
    ).toThrow();
  });
});
