import { Observable } from 'rxjs';
import { AccountDetails } from './account-prefill';

export abstract class AccountTokens {
  abstract make(details: AccountDetails, publishableKey: string): Observable<string>;
}
