import { Clock, Instant } from '@market-miam/common';
import { AttemptWindow } from './attempt-window';

export class CheckoutAttempts {
  constructor(
    private readonly clock: Clock,
    private readonly windows = new Map<string, AttemptWindow>(),
  ) {}

  count(visitor: string): void {
    const now = this.clock.now();
    this.dropOldestWindowsClosedAt(now);
    this.windowOf(visitor, now).admitAt(now);
  }

  private dropOldestWindowsClosedAt(now: Instant): void {
    for (const [visitor, window] of this.windows) {
      if (window.isOpenAt(now)) {
        return;
      }
      this.windows.delete(visitor);
    }
  }

  private windowOf(visitor: string, now: Instant): AttemptWindow {
    const open = this.windows.get(visitor);
    if (open) {
      return open;
    }
    const opened = AttemptWindow.openedAt(now);
    this.windows.set(visitor, opened);
    return opened;
  }
}
