import { LegalIdentityView } from '../legal-identity/legal-identity';

export type AccountDetails = { entity: 'company' | 'individual' };

export class AccountPrefill {
  constructor(private readonly identity: LegalIdentityView) {}

  details(): AccountDetails {
    return { entity: 'company' };
  }
}
