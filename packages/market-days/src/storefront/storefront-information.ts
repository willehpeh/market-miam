import { StorefrontInformationEdited } from './events';

type Recorded = Omit<StorefrontInformationEdited['payload'], 'editedAt'>;

// What the storefront last said about itself.
export interface StorefrontInformation {
  isProvided(): boolean;

  sameAs(payload: Recorded): boolean;
}

// Held as the event recorded it: shreddable fields are not re-validated (ADR 0057). After
// erasure they read back as the shredded sentinel, and a sentinel that failed a constructor
// would make an erased vendor's storefront impossible to load.
export class ProvidedStorefrontInformation implements StorefrontInformation {
  constructor(private readonly _recorded: Recorded) {
  }

  isProvided(): boolean {
    return true;
  }

  // Field by field: jsonb keeps no key order.
  sameAs(payload: Recorded): boolean {
    return (Object.keys(this._recorded) as (keyof Recorded)[]).every((field) => this._recorded[field] === payload[field]);
  }
}

export class NoStorefrontInformation implements StorefrontInformation {
  isProvided(): boolean {
    return false;
  }

  sameAs(): boolean {
    return false;
  }
}
