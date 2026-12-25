import { Observable } from 'rxjs';

export type Checkout = {
  marketId: string;
  basket: { dishId: string; variantId?: string; quantity: number }[];
  acceptedTermsOfSale: string;
  customerName?: string;
};

export type RefusalReason = 'closed' | 'not-yet-open' | 'ended' | 'sold-out' | 'over-cap' | 'not-taking-orders' | 'paused';

export type UnsentCause = 'payments-unavailable' | 'server-fault';

export class CheckoutFailure {
  constructor(
    readonly refused: RefusalReason | null,
    readonly unsentBecause: UnsentCause | null = null,
  ) {}
}

export abstract class Ordering {
  abstract canTakePayments(subdomain: string): Observable<boolean>;
  abstract checkOut(subdomain: string, checkout: Checkout): Observable<string>;
}
