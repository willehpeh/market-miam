import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, concat, concatMap, exhaustMap, first, ignoreElements, interval, map, merge, Observable, of, share, switchMap, take, takeUntil, tap, timer, withLatestFrom } from 'rxjs';
import { Action, Store } from '@ngrx/store';
import { ExternalNavigation } from '../core/external-navigation';
import { PaymentAccount, ServedPaymentAccount, StripeLink } from './payment-account';
import { AccountTokens } from './account-tokens';
import {
  Connect,
  ConnectFailure,
  ConnectionResumed,
  ConnectionTakingLonger,
  ContinueOnStripe,
  ContinueOnStripeFailure,
  LoadPaymentAccount,
  LoadPaymentAccountFailure,
  LoadPaymentAccountSuccess,
  OpenStripe,
  OpenStripeFailure,
  ResumeConnection,
  paymentAccountFeature,
} from './payment-account.state';

const ASK_EVERY = 2_000;
const SLOW_AFTER = 30_000;
const THEN_ASK_EVERY = 10_000;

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

  resumeConnection$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ResumeConnection),
      switchMap(() =>
        this.paymentAccount.view().pipe(
          concatMap((account) => [LoadPaymentAccountSuccess({ account }), ...(account.registration === 'started' ? [ConnectionResumed()] : [])]),
          catchError(() => of(LoadPaymentAccountFailure())),
        ),
      ),
    ),
  );

  connectionResumed$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ConnectionResumed),
      exhaustMap(() => this.onceSettled()),
    ),
  );

  continueOnStripe$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ContinueOnStripe),
      exhaustMap(() => this.visit(this.paymentAccount.onboardingLink(), ContinueOnStripeFailure())),
    ),
  );

  openStripe$ = createEffect(() =>
    this.actions$.pipe(
      ofType(OpenStripe),
      exhaustMap(() => this.visit(this.paymentAccount.dashboardLink(), OpenStripeFailure())),
    ),
  );

  connect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(Connect),
      withLatestFrom(this.store.select(paymentAccountFeature.selectPublishableKey)),
      exhaustMap(([{ details, registrationId }, publishableKey]) =>
        this.tokens.make(details, publishableKey).pipe(
          switchMap((accountToken) => this.paymentAccount.register(registrationId, accountToken)),
          switchMap(() => this.onceSettled()),
          catchError(() => of(ConnectFailure())),
        ),
      ),
    ),
  );

  private visit(link: Observable<StripeLink>, failure: Action): Observable<Action> {
    return link.pipe(
      tap(({ url }) => this.navigation.goTo(url)),
      ignoreElements(),
      catchError(() => of(failure)),
    );
  }

  private onceSettled(): Observable<Action> {
    const settled = this.settledRegistration().pipe(share());
    return merge(
      timer(SLOW_AFTER).pipe(map(() => ConnectionTakingLonger()), takeUntil(settled)),
      settled.pipe(
        concatMap((account) => [
          LoadPaymentAccountSuccess({ account }),
          account.registration === 'confirmed' ? ContinueOnStripe() : ConnectFailure(),
        ]),
      ),
    ).pipe(catchError(() => of(ConnectFailure())));
  }

  private settledRegistration(): Observable<ServedPaymentAccount> {
    return concat(interval(ASK_EVERY).pipe(take(SLOW_AFTER / ASK_EVERY)), interval(THEN_ASK_EVERY)).pipe(
      switchMap(() => this.paymentAccount.view()),
      first(({ registration }) => registration === 'confirmed' || registration === 'failed'),
    );
  }
}
