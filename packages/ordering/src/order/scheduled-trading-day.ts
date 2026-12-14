import { Instant } from '@market-miam/common';
import { Availability } from './availability';
import { Basket } from './basket';
import { BasketLine } from './basket-line';
import { BasketRefusedError } from './basket-refused.error';
import { DishOnMenu, SoldOutDish } from './dish-on-menu';
import { Quote } from './quote';
import { TradingDay } from './trading-day';
import { EndingDay } from './ending-day';

const OFF_THE_MENU = new SoldOutDish();

export type Stand = {
  menu: Map<string, DishOnMenu>;
  closed: boolean;
  opened: boolean;
  ended: boolean;
  takingOrders: boolean;
  paused: boolean;
  endsAt: Instant;
};

export class ScheduledTradingDay implements TradingDay, EndingDay {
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
    return lines.every(line => this.dishFor(line).isOnSale(line)) ? 'available' : 'sold-out';
  }

  quote(basket: Basket): Quote {
    const lines = basket.lines();
    const availability = this.availabilityOf(lines);
    if (availability !== 'available') {
      throw new BasketRefusedError(availability);
    }
    return new Quote(lines.map(line => this.dishFor(line).lineFor(line)));
  }

  answerBy(heldAt: Instant): Instant {
    const answerWindowEnd = heldAt.plusMinutes(ScheduledTradingDay.MINUTES_TO_ANSWER);
    return this.stand.endsAt.isBefore(answerWindowEnd) ? this.stand.endsAt : answerWindowEnd;
  }

  hasEnded(): boolean {
    return this.stand.ended;
  }

  forfeitsUncollected(): boolean {
    return false;
  }

  private dishFor(line: BasketLine): DishOnMenu {
    return this.stand.menu.get(line.dishId().value()) ?? OFF_THE_MENU;
  }
}
