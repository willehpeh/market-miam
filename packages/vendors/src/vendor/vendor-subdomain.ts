import { Subdomain } from '../subdomain-registry/subdomain';

// What the vendor's stream says of their subdomain, held as the event recorded it: the shred
// turns it to SHREDDED, so it is never re-validated (ADR 0057, 0065).
export interface VendorSubdomain {
  sameAs(subdomain: Subdomain): boolean;
}

export class NoSubdomain implements VendorSubdomain {
  sameAs(): boolean {
    return false;
  }
}

export class AssignedSubdomain implements VendorSubdomain {
  constructor(private readonly _name: string) {
  }

  sameAs(subdomain: Subdomain): boolean {
    return subdomain.value() === this._name;
  }
}
