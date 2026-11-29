import { InvalidScheduleError } from '../errors/';
import { OpeningHours } from './opening-hours';
import { LocalDate } from '@market-miam/common';

export class ScheduleDay {
  private readonly _day: string;
  private readonly _hours: OpeningHours;

  constructor(day: string, startTime?: string, endTime?: string) {
    if (!this.isWeekday(day)) {
      throw new InvalidScheduleError(`Invalid day: ${ day }`);
    }
    this._day = day;
    this._hours = OpeningHours.from({ startTime, endTime });
  }

  private isWeekday(day: string) {
    return ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].includes(day);
  }

  fallsOn(date: LocalDate): boolean {
    return this._day === date.dayOfWeek();
  }

  value(): { day: string; startTime?: string; endTime?: string } {
    return { day: this._day, ...this._hours.value() };
  }
}
