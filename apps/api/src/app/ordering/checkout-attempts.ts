import { Clock } from '@market-miam/common';
import { AttemptWindow } from './attempt-window';

export class CheckoutAttempts {
  private readonly windows = new Map<string, AttemptWindow>();

  constructor(private readonly clock: Clock) {}

  count(visitor: string): void {
    this.windowOf(visitor).admit();
  }

  private windowOf(visitor: string): AttemptWindow {
    const now = this.clock.now();
    const open = this.windows.get(visitor);
    if (open?.isOpenAt(now)) {
      return open;
    }
    const opened = AttemptWindow.openedAt(now);
    this.windows.set(visitor, opened);
    return opened;
  }
}
