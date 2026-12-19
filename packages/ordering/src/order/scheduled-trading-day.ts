import { Instant } from '@market-miam/common';
import { Availability } from './availability';
import { Basket } from './basket';
import { BasketLine } from './basket-line';
import { BasketRefusedError } from './basket-refused.error';
import { Menu } from './menu';
import { Quote } from './quote';
import { TradingDay } from './trading-day';
import { EndingDay } from './ending-day';
import { MarketDayClosedError } from './market-day-closed.error';
import { MarketDayEndedError } from './market-day-ended.error';
import { MarketDayNotTodayError } from './market-day-not-today.error';
import { PausableDay } from './pausable-day';
import { Pause } from './pause';

export type Stand = {
  menu: Menu;
  today: boolean;
  closed: boolean;
  opened: boolean;
  ended: boolean;
  takingOrders: boolean;
  paused: boolean;
  endsAt: Instant;
};

export class ScheduledTradingDay implements TradingDay, EndingDay, PausableDay {
  private static readonly MINUTES_TO_ANSWER = 10;

  constructor(private readonly stand: Stand) {}

  availabilityOf(lines: BasketLine[]): Availability {
    if (this.stand.closed) {
      return 'closed';
    }
    if (!this.stand.opened) {
      return 'not-yet-open';
    }
    if (this.stand.ended) {
      return 'ended';
    }
    if (!this.stand.takingOrders) {
      return 'not-taking-orders';
    }
    if (this.stand.paused) {
      return 'paused';
    }
    return this.stand.menu.offersAll(lines) ? 'available' : 'sold-out';
  }

  quote(basket: Basket): Quote {
    const lines = basket.lines();
    const availability = this.availabilityOf(lines);
    if (availability !== 'available') {
      throw new BasketRefusedError(availability);
    }
    return new Quote(lines.map(line => this.stand.menu.lineFor(line)));
  }

  answerBy(heldAt: Instant): Instant {
    const answerWindowEnd = heldAt.plusMinutes(ScheduledTradingDay.MINUTES_TO_ANSWER);
    return this.stand.endsAt.isBefore(answerWindowEnd) ? this.stand.endsAt : answerWindowEnd;
  }

  pausedBy(pause: Pause, instant: Instant): TradingDay {
    return new ScheduledTradingDay({ ...this.stand, paused: this.stand.paused || pause.holdsAt(instant) });
  }

  refusePause(): void {
    if (!this.stand.today) {
      throw new MarketDayNotTodayError();
    }
    if (this.stand.closed) {
      throw new MarketDayClosedError();
    }
    if (this.stand.ended) {
      throw new MarketDayEndedError();
    }
  }

  hasEnded(): boolean {
    return this.stand.ended;
  }

  forfeitsUncollected(): boolean {
    return false;
  }
}
