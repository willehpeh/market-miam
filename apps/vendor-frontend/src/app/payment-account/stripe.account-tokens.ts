import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { AccountTokens } from './account-tokens';
import { AccountPrefill } from './account-prefill';

const ACCOUNT_TOKENS = 'https://api.stripe.com/v2/core/account_tokens';
const GENERAL_RELEASE = '2026-10-28.endive';

@Injectable()
export class StripeAccountTokens implements AccountTokens {
  private readonly http = inject(HttpClient);

  make(prefill: AccountPrefill, publishableKey: string): Observable<string> {
    const details = prefill.details();
    const phone = details.phone ?? undefined;
    const idNumbers = [{ type: 'fr_siren', value: details.siren }];
    const identity =
      details.entity === 'company'
        ? { entity_type: 'company', business_details: { registered_name: details.legalName, phone, id_numbers: idNumbers } }
        : {
            entity_type: 'individual',
            individual: { email: details.contactEmail, phone },
            business_details: { id_numbers: idNumbers },
          };
    return this.http
      .post<{ id: string }>(
        ACCOUNT_TOKENS,
        { contact_email: details.contactEmail, display_name: details.displayName, identity },
        { headers: { Authorization: `Bearer ${publishableKey}`, 'Stripe-Version': GENERAL_RELEASE } },
      )
      .pipe(map(({ id }) => id));
  }
}
