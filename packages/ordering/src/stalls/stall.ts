import { Email } from '@market-miam/common';
import { Subdomain } from '../published-storefronts';

export type StallSnapshot = { name: string; market: string; replyTo?: string };

export type StallDetails = StallSnapshot & { subdomain: string };

export class Stall {
  constructor(
    private readonly _name: string,
    private readonly _market: string,
    private readonly _subdomain: Subdomain,
    private readonly _replyTo?: Email,
  ) {}

  static from({ name, market, subdomain, replyTo }: StallDetails): Stall {
    return new Stall(name, market, new Subdomain(subdomain), replyTo === undefined ? undefined : new Email(replyTo));
  }

  subdomain(): Subdomain {
    return this._subdomain;
  }

  value(): StallSnapshot {
    return { name: this._name, market: this._market, replyTo: this._replyTo?.value() };
  }
}
