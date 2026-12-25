import { Observable } from 'rxjs';

export type Checkout = {
  marketId: string;
  basket: { dishId: string; variantId?: string; quantity: number }[];
  acceptedTermsOfSale: string;
  customerName?: string;
};

export type RefusalReason = 'closed' | 'not-yet-open' | 'ended' | 'sold-out' | 'over-cap' | 'not-taking-orders' | 'paused';

export type UnsentCause = 'no-answer' | 'payments-unavailable' | 'server-fault';

export class CheckoutFailure {
  private constructor(
    readonly refused: RefusalReason | null,
    readonly unsentBecause: UnsentCause | null,
  ) {}

  static answered(refused: RefusalReason | null, otherwise: UnsentCause): CheckoutFailure {
    return new CheckoutFailure(refused, refused ? null : otherwise);
  }
}

export abstract class Ordering {
  abstract canTakePayments(subdomain: string): Observable<boolean>;
  abstract checkOut(subdomain: string, checkout: Checkout): Observable<string>;
}
