export const GITHUB_ACTIVITY_URL = '/github-activity.json';
export const ACTIVITY_LEVELS = [0, 1, 2, 3, 4];
export const DAYS_PER_WEEK = 7;
export const DAY_KEY_OFFSETS: Readonly<Partial<Record<string, number>>> = {
  ArrowDown: 1,
  ArrowLeft: -DAYS_PER_WEEK,
  ArrowRight: DAYS_PER_WEEK,
  ArrowUp: -1,
};
export const MILLISECONDS_PER_DAY = 86_400_000;
