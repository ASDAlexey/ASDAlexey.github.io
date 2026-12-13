import { ACTIVITY_LEVELS, DAYS_PER_WEEK, MILLISECONDS_PER_DAY } from './github-activity.constant';
import { type ActivitySnapshot, type CalendarMonth, type ContributionCalendar, type ContributionDay } from './github-activity.interface';

function readDay(value: unknown): ContributionDay | null {
  if (typeof value !== 'object' || value === null || !('date' in value) || !('count' in value) || !('level' in value)) {
    return null;
  }

  const { date, count, level } = value;

  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof count !== 'number' ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    typeof level !== 'number' ||
    !ACTIVITY_LEVELS.includes(level) ||
    (count === 0) !== (level === 0)
  ) {
    return null;
  }

  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date ? { date, count, level } : null;
}

export function readSnapshot(value: unknown): ActivitySnapshot | null {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('status' in value) ||
    value.status !== 'available' ||
    !('fetchedAt' in value) ||
    typeof value.fetchedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.fetchedAt)) ||
    !('days' in value) ||
    !Array.isArray(value.days) ||
    value.days.length < 365 ||
    value.days.length > 366
  ) {
    return null;
  }

  const days: ContributionDay[] = [];
  let previous: number | undefined;
  let total = 0;

  for (const candidate of value.days) {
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

  return { fetchedAt: value.fetchedAt, days, total };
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

    if ((!last || date.getUTCDate() === 1) && (!last || column - last.column >= 3)) {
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
