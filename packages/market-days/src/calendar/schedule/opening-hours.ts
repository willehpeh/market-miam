import { InvalidScheduleError } from '../errors/';

export class OpeningHours {
  constructor(
    private readonly start: string,
    private readonly end?: string
  ) {
    if (this.closesBeforeItOpens()) {
      throw new InvalidScheduleError('End time must be after start time');
    }
  }

  value(): { startTime: string; endTime?: string } {
    return this.end ? { startTime: this.start, endTime: this.end } : { startTime: this.start };
  }

  private closesBeforeItOpens(): boolean {
    return !!this.end && this.end <= this.start;
  }
}
