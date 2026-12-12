import { Observable } from 'rxjs';
import { AccountPrefill } from './account-prefill';

export abstract class AccountTokens {
  abstract make(prefill: AccountPrefill, publishableKey: string): Observable<string>;
}
