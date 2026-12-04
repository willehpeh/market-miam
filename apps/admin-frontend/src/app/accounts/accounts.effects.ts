import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, of, switchMap } from 'rxjs';
import { Accounts } from './accounts';
import { LoadAccounts, LoadAccountsFailure, LoadAccountsRefused, LoadAccountsSuccess } from './accounts.state';
import { LoginSuccess } from '../core/auth/auth.state';

@Injectable()
export class AccountsEffects {
  private readonly actions$ = inject(Actions);
  private readonly accounts = inject(Accounts);

  loadOnSignIn$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoginSuccess),
      map(() => LoadAccounts()),
    ),
  );

  load$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadAccounts),
      switchMap(() =>
        this.accounts.list().pipe(
          map((answer) => (answer === 'refused' ? LoadAccountsRefused() : LoadAccountsSuccess({ accounts: answer }))),
          catchError(() => of(LoadAccountsFailure())),
        ),
      ),
    ),
  );
}
