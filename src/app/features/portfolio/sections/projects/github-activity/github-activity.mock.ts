import { MILLISECONDS_PER_DAY } from './github-activity.constant';
import { type ContributionDay } from './github-activity.interface';

export const SNAPSHOT_DATE = '2026-01-01T09:00:00Z';

export function exampleDays(): ContributionDay[] {
  return Array.from({ length: 365 }, (_, index): ContributionDay => ({
    date: new Date(Date.UTC(2025, 0, 1) + index * MILLISECONDS_PER_DAY).toISOString().slice(0, 10),
    count: index === 0 ? 1234 : 0,
    level: index === 0 ? 4 : 0,
  }));
}

export function exampleSnapshot(days = exampleDays()): { status: string; fetchedAt: string; days: ContributionDay[] } {
  return { status: 'available', fetchedAt: SNAPSHOT_DATE, days };
}
