import { Instant } from '@market-miam/common';
import { Aggregate } from '@market-miam/event-sourcing';
import { PausableOrders, VendorMarketDay } from '../order';
import { OnlineOrdersPaused, OnlineOrdersResumed } from './events';
import { NoPause } from './no-pause';
import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PausedUntilResumed } from './paused-until-resumed';
import { PauseState } from './pause-state';
import { TimedPause } from './timed-pause';

export class OnlineOrdersPause extends Aggregate implements PausableOrders {
  private _state: PauseState = new NoPause();

  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  pause(pausedAt: Instant, until?: Instant) {
    this.raise(this.paused(pausedAt, until));
  }

  resume(resumedAt: Instant) {
    if (this.isPausedAt(resumedAt)) {
      this.raise(this.resumed(resumedAt));
    }
  }

  isPausedAt(instant: Instant): boolean {
    return this._state.isPausedAt(instant);
  }

  viewAt(instant: Instant): OnlineOrdersPauseView {
    return this._state.viewAt(instant);
  }

  streamId(): string {
    return `ordering-online-orders-pause/${this._day.id()}`;
  }

  apply(event: OnlineOrdersPaused | OnlineOrdersResumed): void {
    switch (event.type) {
      case 'OnlineOrdersPaused':
        this._state = this.pausedSince(new Instant(event.payload.pausedAt), event.payload.until);
        break;
      case 'OnlineOrdersResumed':
        this._state = new NoPause();
        break;
    }
  }

  private pausedSince(since: Instant, until?: string): PauseState {
    return until ? new TimedPause(since, new Instant(until)) : new PausedUntilResumed(since);
  }

  private paused(pausedAt: Instant, until?: Instant): OnlineOrdersPaused {
    const { marketId, date } = this._day.value();
    return {
      type: 'OnlineOrdersPaused',
      payload: { marketId, date, pausedAt: pausedAt.value(), until: until?.value() },
      version: 1,
    };
  }

  private resumed(resumedAt: Instant): OnlineOrdersResumed {
    const { marketId, date } = this._day.value();
    return { type: 'OnlineOrdersResumed', payload: { marketId, date, resumedAt: resumedAt.value() }, version: 1 };
  }
}
