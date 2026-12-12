import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, ignoreElements, map, of, switchMap, tap } from 'rxjs';
import { ExternalNavigation } from '../core/external-navigation';
import { PaymentAccount } from './payment-account';
import {
  ContinueOnStripe,
  ContinueOnStripeFailure,
  LoadPaymentAccount,
  LoadPaymentAccountFailure,
  LoadPaymentAccountSuccess,
} from './payment-account.state';

@Injectable()
export class PaymentAccountEffects {
  private readonly actions$ = inject(Actions);
  private readonly paymentAccount = inject(PaymentAccount);
  private readonly navigation = inject(ExternalNavigation);

  loadPaymentAccount$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadPaymentAccount),
      switchMap(() =>
        this.paymentAccount.view().pipe(
          map((account) => LoadPaymentAccountSuccess({ account })),
          catchError(() => of(LoadPaymentAccountFailure())),
        ),
      ),
    ),
  );

  continueOnStripe$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ContinueOnStripe),
      exhaustMap(() =>
        this.paymentAccount.onboardingLink().pipe(
          tap(({ url }) => this.navigation.goTo(url)),
          ignoreElements(),
          catchError(() => of(ContinueOnStripeFailure())),
        ),
      ),
    ),
  );
}
