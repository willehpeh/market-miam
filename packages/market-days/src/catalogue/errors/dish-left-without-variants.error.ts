import { DomainError } from '@market-miam/common';

export class DishLeftWithoutVariantsError extends DomainError {
  override readonly name = 'DishLeftWithoutVariantsError';

  constructor() {
    super('A dish on the menu keeps at least one of its variants');
  }
}
