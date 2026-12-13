import { ACTIVITY_LEVELS, DAYS_PER_WEEK, MILLISECONDS_PER_DAY } from './github-activity.constant';
import { type ActivitySnapshot, type CalendarMonth, type ContributionCalendar, type ContributionDay } from './github-activity.interface';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSafeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value);
}

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  const isoDate = new Date(value).toJSON();
  return isoDate === `${value}T00:00:00.000Z` && isoDate.length === 24;
}

function readDay(value: unknown): ContributionDay | null {
  if (!isRecord(value)) {
    return null;
  }

  const { date, count, level: rawLevel } = value;
  const level = ACTIVITY_LEVELS.find((candidate) => candidate === rawLevel);

  if (!isCalendarDate(date) || !isSafeInteger(count) || count < 0 || level === undefined || (count === 0) !== (level === 0)) {
    return null;
  }

  return { date, count, level };
}

export function readSnapshot(value: unknown): ActivitySnapshot | null {
  if (!isRecord(value)) {
    return null;
  }

  const { status, fetchedAt, days: rawDays } = value;

  if (
    status !== 'available' ||
    typeof fetchedAt !== 'string' ||
    !Number.isFinite(Date.parse(fetchedAt)) ||
    !Array.isArray(rawDays) ||
    rawDays.length < 365 ||
    rawDays.length > 366
  ) {
    return null;
  }

  const days: ContributionDay[] = [];
  let previous: number | undefined;
  let total = 0;

  for (const candidate of rawDays) {
    const day = readDay(candidate);

    if (!day) {
      return null;
    }

    const timestamp = Date.parse(day.date);
    total += day.count;

    if ((previous !== undefined && timestamp - previous !== MILLISECONDS_PER_DAY) || !Number.isSafeInteger(total)) {
      return null;
    }

    days.push(day);
    previous = timestamp;
  }

  return { fetchedAt, days, total };
}

export function buildCalendar(snapshot: ActivitySnapshot, locale: string): ContributionCalendar {
  const first = snapshot.days[0];
  const offset = first ? new Date(first.date).getUTCDay() : 0;
  const dayFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
  const countFormat = new Intl.NumberFormat(locale);
  const months: CalendarMonth[] = [];
  const cells = snapshot.days.map((day, index) => {
    const date = new Date(day.date);
    const row = ((index + offset) % DAYS_PER_WEEK) + 2;
    const column = Math.floor((index + offset) / DAYS_PER_WEEK) + 1;
    const last = months.at(-1);

    if (!last || (date.getUTCDate() === 1 && column - last.column >= 3)) {
      months.push({ column, label: monthFormat.format(date) });
    }

    const dateLabel = dayFormat.format(date);
    const countLabel = countFormat.format(day.count);
    const label = $localize`:@@projects.githubActivity.dayLabel:${dateLabel}:date: · Contributions: ${countLabel}:count:`;

    return { ...day, row, column, dateLabel, countLabel, label };
  });

  return {
    cells,
    months,
    columns: Math.ceil((snapshot.days.length + offset) / DAYS_PER_WEEK),
    totalLabel: countFormat.format(snapshot.total),
    fetchedAtLabel: dayFormat.format(new Date(snapshot.fetchedAt)),
  };
}
