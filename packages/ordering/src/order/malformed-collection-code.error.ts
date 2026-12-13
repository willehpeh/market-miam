import { DomainError } from '@market-miam/common';

export class MalformedCollectionCodeError extends DomainError {
  override readonly name = 'MalformedCollectionCodeError';

  constructor() {
    super('Collection code is malformed');
  }
}
