import { DomainError } from '@market-miam/common';

export class VariantNotPlannedError extends DomainError {
  override readonly name = 'VariantNotPlannedError';

  constructor() {
    super('Variant left off the market day’s menu');
  }
}
