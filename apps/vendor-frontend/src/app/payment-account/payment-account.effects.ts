import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, of, switchMap } from 'rxjs';
import { PaymentAccount } from './payment-account';
import { LoadPaymentAccount, LoadPaymentAccountFailure, LoadPaymentAccountSuccess } from './payment-account.state';

@Injectable()
export class PaymentAccountEffects {
  private readonly actions$ = inject(Actions);
  private readonly paymentAccount = inject(PaymentAccount);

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
}
