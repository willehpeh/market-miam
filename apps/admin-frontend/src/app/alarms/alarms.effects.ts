import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, of, switchMap } from 'rxjs';
import { LoginSuccess } from '../core/auth/auth.state';
import { Alarms } from './alarms';
import { LoadAlarms, LoadAlarmsFailure, LoadAlarmsSuccess } from './alarms.state';

@Injectable()
export class AlarmsEffects {
  private readonly actions$ = inject(Actions);
  private readonly alarms = inject(Alarms);

  loadOnSignIn$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoginSuccess),
      map(() => LoadAlarms()),
    ),
  );

  load$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadAlarms),
      switchMap(() =>
        this.alarms.list().pipe(
          map((alarms) => LoadAlarmsSuccess({ alarms })),
          catchError(() => of(LoadAlarmsFailure())),
        ),
      ),
    ),
  );
}
