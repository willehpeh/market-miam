import { InvalidScheduleError } from '../errors/';
import { OpeningHours } from './opening-hours';
import { LocalDate, Weekday } from '@market-miam/common';

export class ScheduleDay {
  private readonly _weekday: Weekday;
  private readonly _hours: OpeningHours;

  constructor(day: string, startTime?: string, endTime?: string) {
    const weekday = Weekday.named(day).at(0);
    if (!weekday) {
      throw new InvalidScheduleError(`Invalid day: ${ day }`);
    }
    this._weekday = weekday;
    this._hours = OpeningHours.from({ startTime, endTime });
  }

  fallsOn(date: LocalDate): boolean {
    return date.dayOfWeek().equals(this._weekday);
  }

  value(): { day: string; startTime?: string; endTime?: string } {
    return { day: this._weekday.value(), ...this._hours.value() };
  }
}
