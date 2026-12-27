import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, of, switchMap } from 'rxjs';
import { LoginSuccess } from '../core/auth/auth.state';
import { EventsSetAside } from './events-set-aside';
import { LoadEventsSetAside, LoadEventsSetAsideFailure, LoadEventsSetAsideSuccess } from './events-set-aside.state';

@Injectable()
export class EventsSetAsideEffects {
  private readonly actions$ = inject(Actions);
  private readonly eventsSetAside = inject(EventsSetAside);

  loadOnSignIn$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoginSuccess),
      map(() => LoadEventsSetAside()),
    ),
  );

  load$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadEventsSetAside),
      switchMap(() =>
        this.eventsSetAside.list().pipe(
          map((events) => LoadEventsSetAsideSuccess({ events })),
          catchError(() => of(LoadEventsSetAsideFailure())),
        ),
      ),
    ),
  );
}
