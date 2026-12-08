import { Clock } from './clock';
import { Instant } from './instant';

export class StubClock extends Clock {
  constructor(private readonly instant: () => Instant) {
    super();
  }

  now(): Instant {
    return this.instant();
  }
}
