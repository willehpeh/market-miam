import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { AccountTokens } from './account-tokens';
import { AccountPrefill } from './account-prefill';

@Injectable()
export class StripeAccountTokens implements AccountTokens {
  private readonly http = inject(HttpClient);

  make(prefill: AccountPrefill, publishableKey: string): Observable<string> {
    const details = prefill.details();
    return this.http
      .post<{ id: string }>(
        'https://api.stripe.com/v2/core/account_tokens',
        {
          contact_email: details.contactEmail,
          display_name: details.displayName,
          identity:
            details.entity === 'company'
              ? {
                  entity_type: 'company',
                  business_details: {
                    registered_name: details.legalName,
                    phone: details.phone ?? undefined,
                    id_numbers: [{ type: 'fr_siren', value: details.siren }],
                  },
                }
              : {
                  entity_type: 'individual',
                  individual: { email: details.contactEmail, phone: details.phone ?? undefined },
                  business_details: { id_numbers: [{ type: 'fr_siren', value: details.siren }] },
                },
        },
        { headers: { Authorization: `Bearer ${publishableKey}`, 'Stripe-Version': '2026-10-28.endive' } },
      )
      .pipe(map(({ id }) => id));
  }
}
