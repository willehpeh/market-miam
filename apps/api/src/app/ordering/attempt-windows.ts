import { Instant } from '@market-miam/common';
import { AttemptWindow } from './attempt-window';

export class AttemptWindows {
  constructor(
    private readonly budget: number,
    private readonly minutesOpen: number,
    private readonly held = new Map<string, AttemptWindow>(),
  ) {}

  of(visitor: string, now: Instant): AttemptWindow {
    this.dropOldestClosedAt(now);
    const open = this.held.get(visitor);
    if (open) {
      return open;
    }
    const opened = new AttemptWindow(now.plusMinutes(this.minutesOpen), this.budget);
    this.held.set(visitor, opened);
    return opened;
  }

  private dropOldestClosedAt(now: Instant): void {
    for (const [visitor, window] of this.held) {
      if (window.isOpenAt(now)) {
        return;
      }
      this.held.delete(visitor);
    }
  }
}
