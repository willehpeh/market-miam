import { Observable } from 'rxjs';

export abstract class Ordering {
  abstract canTakePayments(subdomain: string): Observable<boolean>;
}
