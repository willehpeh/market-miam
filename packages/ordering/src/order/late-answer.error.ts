import { DomainError } from '@market-miam/common';

export class LateAnswerError extends DomainError {
  override readonly name = 'LateAnswerError';

  constructor() {
    super('The order’s time to answer has passed');
  }
}
