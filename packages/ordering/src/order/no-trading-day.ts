import { Instant } from '@market-miam/common';
import { Availability } from './availability';
import { BasketRefusedError } from './basket-refused.error';
import { Quote } from './quote';
import { TradingDay } from './trading-day';
import { EndingDay } from './ending-day';
import { MarketDayNotTodayError } from './market-day-not-today.error';
import { PausableDay } from './pausable-day';

export class NoTradingDay implements TradingDay, EndingDay, PausableDay {
  availabilityOf(): Availability {
    return 'closed';
  }

  quote(): Quote {
    throw new BasketRefusedError('closed');
  }

  answerBy(heldAt: Instant): Instant {
    return heldAt;
  }

  withOrdersPaused(): TradingDay {
    return this;
  }

  refusePause(): void {
    throw new MarketDayNotTodayError();
  }

  hasEnded(): boolean {
    return true;
  }

  forfeitsUncollected(): boolean {
    return true;
  }
}
