import { Instant } from './instant';
import { LocalDate } from './local-date';

export abstract class Clock {
  abstract now(): Instant;

  today(): LocalDate {
    return this.now().inParis().date();
  }
}
