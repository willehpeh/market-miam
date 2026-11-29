import { LocalDate } from './local-date';

export class Week {
  private constructor(private readonly _monday: LocalDate) {}

  static containing(date: LocalDate): Week {
    const monday = date.plusDays(-date.dayOfWeek().daysFromMonday());
    return Week.starting(monday);
  }

  private static starting(date: LocalDate): Week {
    return new Week(date);
  }

  countUntil(other: Week): number {
    return this._monday.daysUntil(other._monday) / 7;
  }
}
