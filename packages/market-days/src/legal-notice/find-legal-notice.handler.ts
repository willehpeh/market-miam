import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { VendorLegalIdentityViews } from '../vendor-legal-identity-view';
import { FindLegalNotice } from './find-legal-notice';
import { LegalNotice } from './legal-notice';

@QueryHandler(FindLegalNotice)
export class FindLegalNoticeHandler implements IQueryHandler<FindLegalNotice> {
  constructor(private readonly identities: VendorLegalIdentityViews) {}

  async execute({ vendorId }: FindLegalNotice): Promise<LegalNotice | undefined> {
    const identity = await this.identities.findByVendor(vendorId);
    if (!identity) {
      return undefined;
    }
    return {
      legalName: identity.legalName,
      address: `${identity.street}, ${identity.codePostal} ${identity.town}`,
      siret: identity.siret,
      contactEmail: identity.contactEmail,
      phone: identity.phone,
      publicationDirector: identity.legalName,
      vatRegime: identity.vatRegime,
      vatNumber: identity.vatNumber,
      company: null,
      mediator: null,
    };
  }
}
