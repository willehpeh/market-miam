import { LegalIdentityView } from '../legal-identity/legal-identity';

export type AccountDetails = { entity: 'company' | 'individual'; legalName: string };

export class AccountPrefill {
  constructor(private readonly identity: LegalIdentityView) {}

  details(): AccountDetails {
    return {
      entity: this.identity.legalForm === null ? 'individual' : 'company',
      legalName: this.identity.legalName,
    };
  }
}
