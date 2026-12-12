import { LegalIdentityView } from '../legal-identity/legal-identity';
import { InternationalPhone } from './international-phone';

export type AccountDetails = {
  entity: 'company' | 'individual';
  legalName: string | null;
  siren: string;
  contactEmail: string;
  phone: string | null;
};

type Entity = Pick<AccountDetails, 'entity' | 'legalName'>;

export class AccountPrefill {
  private readonly entity: Entity;

  constructor(private readonly identity: LegalIdentityView) {
    this.entity =
      identity.legalForm === null
        ? { entity: 'individual', legalName: null }
        : { entity: 'company', legalName: identity.legalName };
  }

  details(): AccountDetails {
    return {
      ...this.entity,
      siren: this.identity.siret.slice(0, 9),
      contactEmail: this.identity.contactEmail,
      phone: new InternationalPhone(this.identity.phone).value(),
    };
  }
}
