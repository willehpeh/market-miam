import { Clock } from '@market-miam/common';
import { TooManyCheckoutAttemptsError } from './too-many-checkout-attempts.error';

export class CheckoutAttempts {
  private readonly budget = 60;
  private readonly made = new Map<string, number>();

  constructor(private readonly clock: Clock) {}

  count(visitor: string): void {
    const attempts = (this.made.get(visitor) ?? 0) + 1;
    if (attempts > this.budget) {
      throw new TooManyCheckoutAttemptsError();
    }
    this.made.set(visitor, attempts);
  }
}
