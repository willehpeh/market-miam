import { LegalIdentityView } from '../legal-identity/legal-identity';

export type AccountDetails = { entity: 'company' | 'individual'; legalName: string | null };

type Entity = Pick<AccountDetails, 'entity' | 'legalName'>;

export class AccountPrefill {
  private readonly entity: Entity;

  constructor(identity: LegalIdentityView) {
    this.entity =
      identity.legalForm === null
        ? { entity: 'individual', legalName: null }
        : { entity: 'company', legalName: identity.legalName };
  }

  details(): AccountDetails {
    return { ...this.entity };
  }
}
