import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { VendorLegalIdentityView, VendorLegalIdentityViews } from '../vendor-legal-identity-view';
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
      publicationDirector: identity.legalRepresentative ?? identity.legalName,
      vatRegime: identity.vatRegime,
      vatNumber: identity.vatNumber,
      company: this.companyOf(identity),
      mediator: this.mediatorOf(identity),
    };
  }

  private companyOf({ legalForm, shareCapital, registryCity, siren }: VendorLegalIdentityView): LegalNotice['company'] {
    return legalForm && shareCapital && registryCity ? { legalForm, shareCapital, registryCity, siren } : null;
  }

  private mediatorOf({ mediatorName, mediatorUrl }: VendorLegalIdentityView): LegalNotice['mediator'] {
    return mediatorName && mediatorUrl ? { name: mediatorName, url: mediatorUrl } : null;
  }
}
