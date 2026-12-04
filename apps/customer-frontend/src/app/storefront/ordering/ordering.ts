import { Observable } from 'rxjs';

export type Checkout = {
  marketId: string;
  basket: { dishId: string; variant?: string; quantity: number }[];
  acceptedTermsOfSale: string;
};

export abstract class Ordering {
  abstract canTakePayments(subdomain: string): Observable<boolean>;
  abstract checkOut(subdomain: string, checkout: Checkout): Observable<string>;
}
