import { Instant } from '@market-miam/common';
import { Aggregate } from '@market-miam/event-sourcing';
import { VendorMarketDay } from '../order';
import { OnlineOrdersPaused, OnlineOrdersResumed } from './events';
import { PauseLength } from './pause-length';

export class OnlineOrdersPause extends Aggregate {
  private _paused = false;
  private _until?: Instant;

  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  begin(pausedAt: Instant, length: PauseLength) {
    this.raise(this.paused(pausedAt, length.endFrom(pausedAt)));
  }

  end(resumedAt: Instant) {
    if (this._paused && (this._until === undefined || resumedAt.isBefore(this._until))) {
      this.raise(this.resumed(resumedAt));
    }
  }

  streamId(): string {
    return `ordering-online-orders-pause/${this._day.id()}`;
  }

  apply(event: OnlineOrdersPaused | OnlineOrdersResumed): void {
    this._paused = event.type === 'OnlineOrdersPaused';
    this._until = event.type === 'OnlineOrdersPaused' && event.payload.until ? new Instant(event.payload.until) : undefined;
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
