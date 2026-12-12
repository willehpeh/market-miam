import { LegalIdentityView } from '../legal-identity/legal-identity';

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
      phone: this.internationalPhone(),
    };
  }

  private internationalPhone(): string | null {
    const phone = this.identity.phone.replace(/[\s.-]/g, '');
    if (/^\+\d+$/.test(phone)) {
      return phone;
    }
    return /^0\d{9}$/.test(phone) ? `+33${phone.slice(1)}` : null;
  }
}
