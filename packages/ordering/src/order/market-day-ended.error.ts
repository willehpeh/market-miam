import { DomainError } from '@market-miam/common';

export class MarketDayEndedError extends DomainError {
  override readonly name = 'MarketDayEndedError';

  constructor() {
    super('A day whose market has ended takes no pause');
  }
}
