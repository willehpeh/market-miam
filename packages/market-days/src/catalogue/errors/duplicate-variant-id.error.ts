import { DomainError } from '@market-miam/common';

export class DuplicateVariantIdError extends DomainError {
  override readonly name = 'DuplicateVariantIdError';

  constructor(message: string) {
    super(message);
  }
}
