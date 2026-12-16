import { Instant } from '@market-miam/common';
import { TooManyCheckoutAttemptsError } from './too-many-checkout-attempts.error';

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
      throw new TooManyCheckoutAttemptsError(Math.ceil(instant.secondsUntil(this.closes)));
    }
  }
}
