import { Instant } from '@market-miam/common';
import { Aggregate } from '@market-miam/event-sourcing';
import { Pause, VendorMarketDay } from '../order';
import { OnlineOrdersPaused, OnlineOrdersResumed } from './events';
import { NoPause } from './no-pause';
import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { OpenEndedPause } from './open-ended-pause';
import { PauseInForce } from './pause-in-force';
import { PauseLength } from './pause-length';
import { TimedPause } from './timed-pause';

export class OnlineOrdersPause extends Aggregate implements Pause {
  private _inForce: PauseInForce = new NoPause();

  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  begin(pausedAt: Instant, length: PauseLength) {
    this.raise(this.paused(pausedAt, length.endFrom(pausedAt)));
  }

  end(resumedAt: Instant) {
    if (this.holdsAt(resumedAt)) {
      this.raise(this.resumed(resumedAt));
    }
  }

  holdsAt(instant: Instant): boolean {
    return this._inForce.holdsAt(instant);
  }

  viewAt(instant: Instant): OnlineOrdersPauseView {
    return this._inForce.viewAt(instant);
  }

  streamId(): string {
    return `ordering-online-orders-pause/${this._day.id()}`;
  }

  apply(event: OnlineOrdersPaused | OnlineOrdersResumed): void {
    switch (event.type) {
      case 'OnlineOrdersPaused':
        this._inForce = event.payload.until ? new TimedPause(new Instant(event.payload.until)) : new OpenEndedPause();
        break;
      case 'OnlineOrdersResumed':
        this._inForce = new NoPause();
        break;
    }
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
