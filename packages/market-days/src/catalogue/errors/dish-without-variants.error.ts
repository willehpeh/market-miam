import { DomainError } from '@market-miam/common';

export class DishWithoutVariantsError extends DomainError {
  override readonly name = 'DishWithoutVariantsError';

  constructor(message: string) {
    super(message);
  }
}
