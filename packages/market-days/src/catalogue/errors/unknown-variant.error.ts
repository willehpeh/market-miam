import { DomainError } from '@market-miam/common';

export class UnknownVariantError extends DomainError {
  override readonly name = 'UnknownVariantError';

  constructor(message: string) {
    super(message);
  }
}
