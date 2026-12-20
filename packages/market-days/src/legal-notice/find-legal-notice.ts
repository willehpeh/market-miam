import { Query } from '@nestjs/cqrs';
import { LegalNotice } from './legal-notice';

export class FindLegalNotice extends Query<LegalNotice | undefined> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
