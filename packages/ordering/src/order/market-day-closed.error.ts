import { DomainError } from '@market-miam/common';

export class MarketDayClosedError extends DomainError {
  override readonly name = 'MarketDayClosedError';

  constructor() {
    super('A day closed by hand takes no pause');
  }
}
