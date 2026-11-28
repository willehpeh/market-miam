import { VendorLegalIdentityProvided } from './events';

type Recorded = VendorLegalIdentityProvided['payload'];

export abstract class LegalIdentityOnRecord {
  abstract isProvided(): boolean;

  abstract alreadyRecords(payload: Recorded): boolean;
}

// Held as the event recorded it: shreddable fields are not re-validated (ADR 0057).
export class ProvidedLegalIdentity implements LegalIdentityOnRecord {
  constructor(private readonly _recorded: Recorded) {
  }

  isProvided(): boolean {
    return true;
  }

  // Field by field: jsonb keeps no key order.
  alreadyRecords(payload: Recorded): boolean {
    return (Object.keys(this._recorded) as (keyof Recorded)[]).every((field) => this._recorded[field] === payload[field]);
  }
}

export class NoLegalIdentity implements LegalIdentityOnRecord {
  isProvided(): boolean {
    return false;
  }

  alreadyRecords(): boolean {
    return false;
  }
}
