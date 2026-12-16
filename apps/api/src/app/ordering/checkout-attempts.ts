import { Clock } from '@market-miam/common';
import { AttemptWindows } from './attempt-windows';

export class CheckoutAttempts {
  private readonly windows = new AttemptWindows(60, 10);

  constructor(private readonly clock: Clock) {}

  count(visitor: string): void {
    const now = this.clock.now();
    this.windows.of(visitor, now).admitAt(now);
  }
}
