import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { someLegalIdentity as identity } from './payment-account.contract';
import { AccountPrefill } from './account-prefill';
import { AccountTokens } from './account-tokens';
import { StripeAccountTokens } from './stripe.account-tokens';

const ACCOUNT_TOKENS = 'https://api.stripe.com/v2/core/account_tokens';

describe('StripeAccountTokens', () => {
  let tokens: AccountTokens;
  let httpCtrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AccountTokens, useClass: StripeAccountTokens },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    tokens = TestBed.inject(AccountTokens);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  });

  it('posts a company’s prefill to Stripe’s account tokens with the publishable key', () => {
    tokens.make(new AccountPrefill(identity, 'Le Comptoir de Marie').details(), 'pk_test_key').subscribe();

    const { request } = httpCtrl.expectOne({ method: 'POST', url: ACCOUNT_TOKENS });
    expect(request.headers.get('Authorization')).toBe('Bearer pk_test_key');
    expect(request.headers.get('Stripe-Version')).toBe('2026-10-28.endive');
    expect(request.body).toEqual({
      contact_email: 'contact@chez-marie.fr',
      display_name: 'Le Comptoir de Marie',
      identity: {
        entity_type: 'company',
        business_details: {
          registered_name: 'Chez Marie SARL',
          address: { line1: '12 rue des Halles', postal_code: '92330', city: 'Sceaux', country: 'fr' },
          phone: '+33612345678',
          id_numbers: [{ type: 'fr_siren', value: '732829320' }],
        },
      },
    });
  });

  it('posts an individual’s prefill without a registered name', () => {
    tokens.make(new AccountPrefill({ ...identity, legalForm: null }, 'Le Comptoir de Marie').details(), 'pk_test_key').subscribe();

    const { request } = httpCtrl.expectOne({ method: 'POST', url: ACCOUNT_TOKENS });
    expect(request.body).toEqual({
      contact_email: 'contact@chez-marie.fr',
      display_name: 'Le Comptoir de Marie',
      identity: {
        entity_type: 'individual',
        individual: {
          email: 'contact@chez-marie.fr',
          address: { line1: '12 rue des Halles', postal_code: '92330', city: 'Sceaux', country: 'fr' },
          phone: '+33612345678',
        },
        business_details: { id_numbers: [{ type: 'fr_siren', value: '732829320' }] },
      },
    });
  });

  it.each([
    [
      'a company',
      'SARL',
      {
        entity_type: 'company',
        business_details: {
          registered_name: 'Chez Marie SARL',
          address: { line1: '12 rue des Halles', postal_code: '92330', city: 'Sceaux', country: 'fr' },
          id_numbers: [{ type: 'fr_siren', value: '732829320' }],
        },
      },
    ],
    [
      'an individual',
      null,
      {
        entity_type: 'individual',
        individual: { email: 'contact@chez-marie.fr', address: { line1: '12 rue des Halles', postal_code: '92330', city: 'Sceaux', country: 'fr' } },
        business_details: { id_numbers: [{ type: 'fr_siren', value: '732829320' }] },
      },
    ],
  ])('leaves the phone out of %s’s prefill that has none', (_, legalForm, phoneless) => {
    tokens.make(new AccountPrefill({ ...identity, legalForm, phone: '12 34' }, 'Le Comptoir de Marie').details(), 'pk_test_key').subscribe();

    const { request } = httpCtrl.expectOne({ method: 'POST', url: ACCOUNT_TOKENS });
    expect(request.body.identity).toEqual(phoneless);
  });

  it('answers the token Stripe makes', () => {
    let made: string | undefined;
    tokens.make(new AccountPrefill(identity, 'Le Comptoir de Marie').details(), 'pk_test_key').subscribe((token) => (made = token));

    httpCtrl.expectOne({ method: 'POST', url: ACCOUNT_TOKENS }).flush({ id: 'accttok_test_1', object: 'v2.core.account_token' });

    expect(made).toBe('accttok_test_1');
  });
});
