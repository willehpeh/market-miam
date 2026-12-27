import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, Observable, of, switchMap } from 'rxjs';
import { LoginSuccess } from '../core/auth/auth.state';
import { Action } from '@ngrx/store';
import { EventSetAside, EventsSetAside } from './events-set-aside';
import {
  DismissEvent,
  EventActedOn,
  EventActionFailed,
  LoadEventsSetAside,
  LoadEventsSetAsideFailure,
  LoadEventsSetAsideSuccess,
  RunEventAgain,
} from './events-set-aside.state';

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

  runAgain$ = createEffect(() =>
    this.actions$.pipe(
      ofType(RunEventAgain),
      exhaustMap(({ event }) => this.outcomeOf(this.eventsSetAside.runAgain(event), event)),
    ),
  );

  dismiss$ = createEffect(() =>
    this.actions$.pipe(
      ofType(DismissEvent),
      exhaustMap(({ event }) => this.outcomeOf(this.eventsSetAside.dismiss(event), event)),
    ),
  );

  readAgainOnceActedOn$ = createEffect(() =>
    this.actions$.pipe(
      ofType(EventActedOn),
      map(() => LoadEventsSetAside()),
    ),
  );

  private outcomeOf(call: Observable<void>, event: EventSetAside): Observable<Action> {
    return call.pipe(
      map(() => EventActedOn()),
      catchError(() => of(EventActionFailed({ event }))),
    );
  }
}
