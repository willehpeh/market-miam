import { Instant } from '@market-miam/common';
import { TooManyCheckoutAttemptsError } from './too-many-checkout-attempts.error';

export class AttemptWindow {
  private readonly budget = 60;
  private attempts = 0;

  private constructor(private readonly closes: Instant) {}

  static openedAt(instant: Instant): AttemptWindow {
    return new AttemptWindow(instant.plusMinutes(10));
  }

  isOpenAt(instant: Instant): boolean {
    return instant.isBefore(this.closes);
  }

  admitAt(instant: Instant): void {
    this.attempts += 1;
    if (this.attempts > this.budget) {
      throw new TooManyCheckoutAttemptsError(Math.ceil(instant.secondsUntil(this.closes)));
    }
  }
}
