import { Clock, Instant } from '@market-miam/common';

export class FakeClock extends Clock {
  private instant: Instant;

  constructor(instant: string) {
    super();
    this.instant = new Instant(instant);
  }

  moveTo(instant: string): void {
    this.instant = new Instant(instant);
  }

  now(): Instant {
    return this.instant;
  }
}
