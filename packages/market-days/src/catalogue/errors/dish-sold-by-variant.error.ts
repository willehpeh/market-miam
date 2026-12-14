import { DomainError } from '@market-miam/common';

export class DishSoldByVariantError extends DomainError {
  override readonly name = 'DishSoldByVariantError';

  constructor(message: string) {
    super(message);
  }
}
