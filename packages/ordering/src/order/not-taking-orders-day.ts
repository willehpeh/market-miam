import { Instant } from '@market-miam/common';
import { Availability } from './availability';
import { BasketRefusedError } from './basket-refused.error';
import { Quote } from './quote';
import { TradingDay } from './trading-day';

export class NotTakingOrdersDay implements TradingDay {
  availabilityOf(): Availability {
    return 'not-taking-orders';
  }

  quote(): Quote {
    throw new BasketRefusedError('not-taking-orders');
  }

  answerBy(heldAt: Instant): Instant {
    return heldAt;
  }

  hasEnded(): boolean {
    return false;
  }

  forfeitsUncollected(): boolean {
    return false;
  }
}
