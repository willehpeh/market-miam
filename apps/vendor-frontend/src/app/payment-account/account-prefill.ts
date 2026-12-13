import { LegalIdentityView } from '../legal-identity/legal-identity';
import { InternationalPhone } from './international-phone';

type Entity = { entity: 'company'; legalName: string } | { entity: 'individual' };

export type AccountDetails = Entity & {
  siren: string;
  contactEmail: string;
  address: { street: string; codePostal: string; town: string };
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
      address: { street: this.identity.street, codePostal: this.identity.codePostal, town: this.identity.town },
      phone: new InternationalPhone(this.identity.phone).value(),
      displayName: this.storefrontName,
    };
  }
}
