import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { AccountTokens } from './account-tokens';
import { AccountDetails } from './account-prefill';

const ACCOUNT_TOKENS = 'https://api.stripe.com/v2/core/account_tokens';
const GENERAL_RELEASE = '2026-10-28.endive';

@Injectable()
export class StripeAccountTokens implements AccountTokens {
  private readonly http = inject(HttpClient);

  make(details: AccountDetails, publishableKey: string): Observable<string> {
    return this.http
      .post<{ id: string }>(
        ACCOUNT_TOKENS,
        { contact_email: details.contactEmail, display_name: details.displayName, identity: this.identityOf(details) },
        { headers: { Authorization: `Bearer ${publishableKey}`, 'Stripe-Version': GENERAL_RELEASE } },
      )
      .pipe(map(({ id }) => id));
  }

  private identityOf(details: AccountDetails) {
    const phone = details.phone ?? undefined;
    const idNumbers = [{ type: 'fr_siren', value: details.siren }];
    switch (details.entity) {
      case 'company':
        return {
          entity_type: 'company',
          business_details: { registered_name: details.legalName, address: this.addressOf(details), phone, id_numbers: idNumbers },
        };
      case 'individual':
        return {
          entity_type: 'individual',
          individual: { email: details.contactEmail, address: this.addressOf(details), phone },
          business_details: { id_numbers: idNumbers },
        };
      default:
        return details satisfies never;
    }
  }

  private addressOf({ address }: AccountDetails) {
    return { line1: address.street, postal_code: address.codePostal, city: address.town, country: 'fr' };
  }
}
