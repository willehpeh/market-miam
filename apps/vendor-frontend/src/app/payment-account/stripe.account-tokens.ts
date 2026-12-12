import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ignoreElements, Observable } from 'rxjs';
import { AccountTokens } from './account-tokens';
import { AccountPrefill } from './account-prefill';

@Injectable()
export class StripeAccountTokens implements AccountTokens {
  private readonly http = inject(HttpClient);

  make(prefill: AccountPrefill, publishableKey: string): Observable<string> {
    const details = prefill.details();
    return this.http
      .post(
        'https://api.stripe.com/v2/core/account_tokens',
        {
          contact_email: details.contactEmail,
          display_name: details.displayName,
          identity: {
            entity_type: details.entity,
            business_details: {
              registered_name: details.legalName,
              phone: details.phone,
              id_numbers: [{ type: 'fr_siren', value: details.siren }],
            },
          },
        },
        { headers: { Authorization: `Bearer ${publishableKey}`, 'Stripe-Version': '2026-10-28.endive' } },
      )
      .pipe(ignoreElements());
  }
}
