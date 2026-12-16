import { Clock } from '@market-miam/common';
import { AttemptWindows } from './attempt-windows';

export class CustomerOrderAttempts {
  private readonly windows = new AttemptWindows(300, 10);

  constructor(private readonly clock: Clock) {}

  count(visitor: string): void {
    const now = this.clock.now();
    this.windows.of(visitor, now).admitAt(now);
  }
}
