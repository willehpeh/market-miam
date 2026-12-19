import { Instant } from '@market-miam/common';
import { Aggregate } from '@market-miam/event-sourcing';
import { VendorMarketDay } from '../order';
import { OnlineOrdersPaused } from './events';
import { PauseLength } from './pause-length';

export class OnlineOrdersPause extends Aggregate {
  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  begin(pausedAt: Instant, length: PauseLength) {
    this.raise(this.paused(pausedAt, length.endFrom(pausedAt)));
  }

  streamId(): string {
    return `ordering-online-orders-pause/${this._day.id()}`;
  }

  apply(): void {
    return;
  }

  private paused(pausedAt: Instant, until?: Instant): OnlineOrdersPaused {
    const { marketId, date } = this._day.value();
    return {
      type: 'OnlineOrdersPaused',
      payload: { marketId, date, pausedAt: pausedAt.value(), until: until?.value() },
      version: 1,
    };
  }
}
