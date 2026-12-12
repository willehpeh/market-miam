import { LegalIdentityView } from '../legal-identity/legal-identity';
import { InternationalPhone } from './international-phone';

type Entity = { entity: 'company'; legalName: string } | { entity: 'individual' };

export type AccountDetails = Entity & {
  siren: string;
  contactEmail: string;
  phone: string | null;
  displayName: string;
};

export class AccountPrefill {
  private readonly entity: Entity;

  constructor(
    private readonly identity: LegalIdentityView,
    private readonly storefrontName: string,
  ) {
    this.entity =
      identity.legalForm === null ? { entity: 'individual' } : { entity: 'company', legalName: identity.legalName };
  }

  details(): AccountDetails {
    return {
      ...this.entity,
      siren: this.identity.siret.slice(0, 9),
      contactEmail: this.identity.contactEmail,
      phone: new InternationalPhone(this.identity.phone).value(),
      displayName: this.storefrontName,
    };
  }
}
