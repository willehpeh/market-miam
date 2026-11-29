import { LocalTime } from '@market-miam/common';
import { InvalidScheduleError } from '../errors/';

export class OpeningHours {
  private readonly start: LocalTime;
  private readonly end?: LocalTime;

  constructor(start: string, end?: string) {
    this.start = new LocalTime(start);
    this.end = end ? new LocalTime(end) : undefined;
    if (this.end && !this.end.isAfter(this.start)) {
      throw new InvalidScheduleError('End time must be after start time');
    }
  }

  value(): { startTime: string; endTime?: string } {
    return this.end
      ? { startTime: this.start.value(), endTime: this.end.value() }
      : { startTime: this.start.value() };
  }
}
