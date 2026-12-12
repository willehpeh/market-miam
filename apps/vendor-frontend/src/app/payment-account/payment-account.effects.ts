import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, concatMap, exhaustMap, first, ignoreElements, interval, map, Observable, of, switchMap, tap, timeout, withLatestFrom } from 'rxjs';
import { Store } from '@ngrx/store';
import { ExternalNavigation } from '../core/external-navigation';
import { PaymentAccount, ServedPaymentAccount } from './payment-account';
import { AccountTokens } from './account-tokens';
import {
  Connect,
  ConnectFailure,
  ContinueOnStripe,
  ContinueOnStripeFailure,
  LoadPaymentAccount,
  LoadPaymentAccountFailure,
  LoadPaymentAccountSuccess,
  OpenStripe,
  OpenStripeFailure,
  paymentAccountFeature,
} from './payment-account.state';

const ASK_EVERY = 2_000;
const GIVE_UP_AFTER = 30_000;

@Injectable()
export class PaymentAccountEffects {
  private readonly actions$ = inject(Actions);
  private readonly paymentAccount = inject(PaymentAccount);
  private readonly navigation = inject(ExternalNavigation);
  private readonly tokens = inject(AccountTokens);
  private readonly store = inject(Store);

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

  openStripe$ = createEffect(() =>
    this.actions$.pipe(
      ofType(OpenStripe),
      exhaustMap(() =>
        this.paymentAccount.dashboardLink().pipe(
          tap(({ url }) => this.navigation.goTo(url)),
          ignoreElements(),
          catchError(() => of(OpenStripeFailure())),
        ),
      ),
    ),
  );

  connect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(Connect),
      withLatestFrom(this.store.select(paymentAccountFeature.selectPublishableKey)),
      exhaustMap(([{ details, registrationId }, publishableKey]) =>
        this.tokens.make(details, publishableKey).pipe(
          switchMap((accountToken) => this.paymentAccount.register(registrationId, accountToken)),
          switchMap(() => this.settledRegistration()),
          concatMap((account) => [
            LoadPaymentAccountSuccess({ account }),
            account.registration === 'confirmed' ? ContinueOnStripe() : ConnectFailure(),
          ]),
          catchError(() => of(ConnectFailure())),
        ),
      ),
    ),
  );

  private settledRegistration(): Observable<ServedPaymentAccount> {
    return interval(ASK_EVERY).pipe(
      switchMap(() => this.paymentAccount.view()),
      first(({ registration }) => registration === 'confirmed' || registration === 'failed'),
      timeout({ first: GIVE_UP_AFTER }),
    );
  }
}
