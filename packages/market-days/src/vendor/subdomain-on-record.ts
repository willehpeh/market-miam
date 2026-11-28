import { Subdomain } from '../subdomain-registry/subdomain';

// What the vendor's stream says of their subdomain, held as the event recorded it: the shred
// turns it to SHREDDED, so it is never re-validated (ADR 0057, 0065).
export interface SubdomainOnRecord {
  record(subdomain: Subdomain, proceed: () => void): void;
}

export class NoSubdomainOnRecord implements SubdomainOnRecord {
  record(_subdomain: Subdomain, proceed: () => void): void {
    proceed();
  }
}

export class RecordedSubdomain implements SubdomainOnRecord {
  constructor(private readonly recorded: string) {
  }

  // The same name again records nothing; another, the registry refuses.
  record(subdomain: Subdomain, proceed: () => void): void {
    if (subdomain.value() !== this.recorded) {
      proceed();
    }
  }
}
