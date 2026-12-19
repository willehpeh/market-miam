import { DomainError } from '@market-miam/common';

export class MarketDayNotTodayError extends DomainError {
  override readonly name = 'MarketDayNotTodayError';

  constructor() {
    super('Only today takes a pause');
  }
}
