import { describe, it, expect } from 'vitest';
import { dateOnly, instantRange, localDateKey } from './dates.js';
describe('Calendar date semantics', () => {
  it('rejects impossible dates and disallows timezone-less instants', () => {
    expect(() => dateOnly('2026-02-30')).toThrow();
    expect(() =>
      instantRange('2026-12-24T10:00:00', '2026-12-24T11:00:00'),
    ).toThrow();
  });
  it('uses the profile time zone, not the host time zone', () => {
    expect(
      localDateKey(new Date('2026-12-24T22:30:00Z'), 'Europe/Istanbul'),
    ).toBe('2026-12-25');
  });
});
