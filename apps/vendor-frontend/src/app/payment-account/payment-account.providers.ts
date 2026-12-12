import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideState } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { PaymentAccount } from './payment-account';
import { HttpPaymentAccount } from './http.payment-account';
import { paymentAccountFeature } from './payment-account.state';
import { PaymentAccountEffects } from './payment-account.effects';
import { PaymentAccountFacade } from './payment-account.facade';
import { StorePaymentAccountFacade } from './store.payment-account.facade';
import { AccountTokens } from './account-tokens';
import { StripeAccountTokens } from './stripe.account-tokens';

export function providePaymentAccount(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: PaymentAccount, useClass: HttpPaymentAccount },
    { provide: AccountTokens, useClass: StripeAccountTokens },
    provideState(paymentAccountFeature),
    provideEffects(PaymentAccountEffects),
    { provide: PaymentAccountFacade, useClass: StorePaymentAccountFacade },
  ]);
}
