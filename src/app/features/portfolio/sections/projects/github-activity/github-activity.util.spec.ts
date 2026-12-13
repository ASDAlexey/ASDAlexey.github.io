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

  it.each([
    { name: 'null', body: null },
    { name: 'a primitive', body: 'available' },
    { name: 'a callable body', body: Object.assign((): string => 'available', exampleSnapshot()) },
    { name: 'a missing status', body: { fetchedAt: exampleSnapshot().fetchedAt, days: exampleDays() } },
    { name: 'an unknown status', body: { ...exampleSnapshot(), status: 'unexpected' } },
    { name: 'a missing timestamp', body: { status: 'available', days: exampleDays() } },
    { name: 'a numeric timestamp', body: { ...exampleSnapshot(), fetchedAt: 2025 } },
    { name: 'an unparseable timestamp', body: { ...exampleSnapshot(), fetchedAt: 'invalid' } },
    { name: 'missing days', body: { status: 'available', fetchedAt: exampleSnapshot().fetchedAt } },
    { name: 'a non-array list of days', body: { ...exampleSnapshot(), days: { length: 365 } } },
  ])('rejects a snapshot with $name', ({ body }) => {
    expect(readSnapshot(body)).toBeNull();
  });

  it.each([
    { name: 'a missing date', fields: { date: undefined } },
    { name: 'an array date', fields: { date: ['2025-01-01'] } },
    { name: 'a date with leading whitespace', fields: { date: ' 2025-01-01' } },
    { name: 'a date with trailing whitespace', fields: { date: '2025-01-01 ' } },
    { name: 'an out-of-range month', fields: { date: '2025-13-01' } },
    { name: 'a missing count', fields: { count: undefined } },
    { name: 'a numeric string count', fields: { count: '1234' } },
    { name: 'a fractional count', fields: { count: 1.5 } },
    { name: 'a missing level', fields: { level: undefined } },
    { name: 'a numeric string level', fields: { level: '4' } },
    { name: 'a zero count with a positive level', fields: { count: 0 } },
  ])('rejects a day with $name', ({ fields }) => {
    const [first, ...remaining] = exampleDays();

    expect(readSnapshot({ ...exampleSnapshot(), days: [{ ...first, ...fields }, ...remaining] })).toBeNull();
  });

  it('rejects a date that rolls over to an otherwise consecutive day', () => {
    const days = exampleDays().map((day) => (day.date === '2025-03-02' ? { ...day, date: '2025-02-30' } : day));

    expect(readSnapshot(exampleSnapshot(days))).toBeNull();
  });

  it('rejects dates outside the four-digit year range', () => {
    const days = exampleDays().map((day) => ({ ...day, date: day.date.replace('2025', '+010001') }));

    expect(readSnapshot(exampleSnapshot(days))).toBeNull();
  });

  it('accepts 366 consecutive days but rejects 367', () => {
    const days = [...exampleDays(), { date: '2026-01-01', count: 1, level: 1 }];

    expect(readSnapshot(exampleSnapshot(days))).toStrictEqual({ fetchedAt: exampleSnapshot().fetchedAt, days, total: 1235 });
    expect(readSnapshot(exampleSnapshot([...days, { date: '2026-01-02', count: 0, level: 0 }]))).toBeNull();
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

  it.each([
    { start: 12, expected: [{ column: 1, label: 'Jan' }] },
    {
      start: 11,
      expected: [
        { column: 1, label: 'Jan' },
        { column: 4, label: 'Feb' },
      ],
    },
  ])('spaces month labels for a calendar starting on January $start', ({ start, expected }) => {
    const days = exampleDays().slice(start - 1, 33);

    expect(buildCalendar({ ...exampleSnapshot(days), total: 0 }, 'en-US').months).toStrictEqual(expected);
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
