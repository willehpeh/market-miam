import { Instant } from '@market-miam/common';
import { TooManyAttemptsError } from './too-many-attempts.error';

export class AttemptWindow {
  private attempts = 0;

  constructor(
    private readonly closes: Instant,
    private readonly budget: number,
  ) {}

  isOpenAt(instant: Instant): boolean {
    return instant.isBefore(this.closes);
  }

  admitAt(instant: Instant): void {
    this.attempts += 1;
    if (this.attempts > this.budget) {
      throw new TooManyAttemptsError(Math.ceil(instant.secondsUntil(this.closes)));
    }
  }
}
