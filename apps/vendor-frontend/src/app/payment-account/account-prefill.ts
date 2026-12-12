import { LegalIdentityView } from '../legal-identity/legal-identity';

export type AccountDetails = { entity: 'company' | 'individual'; legalName: string | null };

export class AccountPrefill {
  constructor(private readonly identity: LegalIdentityView) {}

  details(): AccountDetails {
    return {
      entity: this.identity.legalForm === null ? 'individual' : 'company',
      legalName: this.identity.legalForm === null ? null : this.identity.legalName,
    };
  }
}
