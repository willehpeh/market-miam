import { DomainError } from '@market-miam/common';

export class ForeignPhotoError extends DomainError {
  override readonly name = 'ForeignPhotoError';

  constructor() {
    super("A dish's photo must be the vendor's own upload of it");
  }
}
