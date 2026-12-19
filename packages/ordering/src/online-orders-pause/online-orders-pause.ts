import { Instant } from '@market-miam/common';
import { Aggregate } from '@market-miam/event-sourcing';
import { VendorMarketDay } from '../order';
import { OnlineOrdersPaused } from './events';

export class OnlineOrdersPause extends Aggregate {
  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  begin(pausedAt: Instant, minutes: number) {
    this.raise(this.paused(pausedAt, pausedAt.plusMinutes(minutes)));
  }

  streamId(): string {
    return `ordering-online-orders-pause/${this._day.id()}`;
  }

  apply(): void {
    return;
  }

  private paused(pausedAt: Instant, until: Instant): OnlineOrdersPaused {
    const { marketId, date } = this._day.value();
    return {
      type: 'OnlineOrdersPaused',
      payload: { marketId, date, pausedAt: pausedAt.value(), until: until.value() },
      version: 1,
    };
  }
}
