import { Instant } from '@market-miam/common';
import { AttemptWindow } from './attempt-window';

export class AttemptWindows {
  constructor(
    private readonly budget: number,
    private readonly minutesOpen: number,
    private readonly byCaller = new Map<string, AttemptWindow>(),
  ) {}

  count(caller: string, now: Instant): void {
    this.of(caller, now).admitAt(now);
  }

  private of(caller: string, now: Instant): AttemptWindow {
    this.dropOldestClosedAt(now);
    const open = this.byCaller.get(caller);
    if (open) {
      return open;
    }
    const opened = new AttemptWindow(now.plusMinutes(this.minutesOpen), this.budget);
    this.byCaller.set(caller, opened);
    return opened;
  }

  private dropOldestClosedAt(now: Instant): void {
    for (const [caller, window] of this.byCaller) {
      if (window.isOpenAt(now)) {
        return;
      }
      this.byCaller.delete(caller);
    }
  }
}
