import { describe, expect, it } from 'vitest';

import { exampleDays, exampleSnapshot } from './github-activity.mock';
import { buildCalendar, readSnapshot } from './github-activity.util';

describe(readSnapshot, () => {
  it('counts validated contributions and aligns the calendar to UTC weekdays', () => {
    const snapshot = readSnapshot(exampleSnapshot());
    const calendar = buildCalendar({ ...exampleSnapshot(), total: 1234 }, 'en-US');

    expect(snapshot?.total).toBe(1234);

    expect(calendar.cells[0]).toMatchObject({
      date: '2025-01-01',
      row: 5,
      column: 1,
      count: 1234,
      level: 4,
      dateLabel: 'Jan 1, 2025',
      countLabel: '1,234',
      label: 'Jan 1, 2025 · Contributions: 1,234',
    });
    expect(calendar.cells[4]).toMatchObject({ date: '2025-01-05', row: 2, column: 2, label: 'Jan 5, 2025 · Contributions: 0' });
    expect(calendar.months.slice(0, 2)).toStrictEqual([
      { column: 1, label: 'Jan' },
      { column: 5, label: 'Feb' },
    ]);
    expect(calendar.columns).toBe(53);
  });

  it('keeps a valid year with zero contributions distinct from unavailable data', () => {
    const days = exampleDays().map(({ date }) => ({ date, count: 0, level: 0 }));

    expect(readSnapshot(exampleSnapshot(days))?.total).toBe(0);
    expect(readSnapshot({ status: 'unavailable' })).toBeNull();
  });

  it('rejects malformed, mismatched and discontinuous day data', () => {
    const invalid = [
      { date: '2025-02-30', count: 1, level: 2 },
      { date: '2025-01-01', count: -1, level: 2 },
      { date: '2025-01-01', count: 1, level: 0 },
      { date: '2025-01-01', count: 0, level: 8 },
      { date: '2024-12-31', count: 1, level: 1 },
    ];

    expect(invalid.map((first) => readSnapshot(exampleSnapshot([first, ...exampleDays().slice(1)])))).toStrictEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(readSnapshot(exampleSnapshot([]))).toBeNull();
    expect(readSnapshot({ ...exampleSnapshot(), days: [null, ...exampleDays().slice(1)] })).toBeNull();
  });

  it('produces no grid columns when there are no dates', () => {
    expect(buildCalendar({ ...exampleSnapshot([]), total: 0 }, 'en-US')).toStrictEqual({
      columns: 0,
      cells: [],
      months: [],
      totalLabel: '0',
      fetchedAtLabel: 'Jan 1, 2026',
    });
  });
});
