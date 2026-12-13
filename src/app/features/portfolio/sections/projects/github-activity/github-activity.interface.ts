export interface ContributionDay {
  readonly date: string;
  readonly count: number;
  readonly level: number;
}

export interface ActivitySnapshot {
  readonly fetchedAt: string;
  readonly days: readonly ContributionDay[];
  readonly total: number;
}

export interface CalendarCell extends ContributionDay {
  readonly row: number;
  readonly column: number;
  readonly label: string;
  readonly dateLabel: string;
  readonly countLabel: string;
}

export interface CalendarMonth {
  readonly column: number;
  readonly label: string;
}

export interface ContributionCalendar {
  readonly cells: readonly CalendarCell[];
  readonly months: readonly CalendarMonth[];
  readonly columns: number;
  readonly totalLabel: string;
  readonly fetchedAtLabel: string;
}
