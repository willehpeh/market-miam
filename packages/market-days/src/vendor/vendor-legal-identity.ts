import { VendorLegalIdentityProvided } from './events';

type Recorded = VendorLegalIdentityProvided['payload'];

export interface VendorLegalIdentity {
  isProvided(): boolean;

  sameAs(payload: Recorded): boolean;

  vatRegime(): string | undefined;
}

// Held as the event recorded it: shreddable fields are not re-validated (ADR 0057).
export class ProvidedLegalIdentity implements VendorLegalIdentity {
  constructor(private readonly _recorded: Recorded) {
  }

  isProvided(): boolean {
    return true;
  }

  // Field by field: jsonb keeps no key order.
  sameAs(payload: Recorded): boolean {
    return (Object.keys(this._recorded) as (keyof Recorded)[]).every((field) => this._recorded[field] === payload[field]);
  }

  vatRegime(): string {
    return this._recorded.vatRegime;
  }
}

export class NoLegalIdentity implements VendorLegalIdentity {
  isProvided(): boolean {
    return false;
  }

  sameAs(): boolean {
    return false;
  }

  vatRegime(): undefined {
    return undefined;
  }
}
