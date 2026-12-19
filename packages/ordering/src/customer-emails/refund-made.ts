import { RefundEmail, RefundEmailSnapshot } from './refund-email';

export class RefundMade {
  constructor(private readonly _refund: RefundEmail) {}

  value(): RefundEmailSnapshot {
    return this._refund.value();
  }
}
