import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, EMPTY, exhaustMap, filter, map, of, switchMap, tap, withLatestFrom } from 'rxjs';
import { BrowserLocation } from '../../core/browser-location';
import { StorefrontHost } from '../../core/storefront-host';
import { live } from '../live-status';
import { LoadStorefrontSuccess } from '../storefront.state';
import { Ordering } from './ordering';
import { CheckOut, LoadOrdering, LoadOrderingFailure, LoadOrderingSuccess, orderingFeature, selectCheckout } from './ordering.state';

@Injectable()
export class OrderingEffects {
  private readonly actions$ = inject(Actions);
  private readonly ordering = inject(Ordering);
  private readonly store = inject(Store);
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly subdomain = inject(StorefrontHost).subdomain;
  private readonly browserLocation = inject(BrowserLocation);

  loadOrdering$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadOrdering),
      switchMap(({ subdomain }) =>
        this.ordering.canTakePayments(subdomain).pipe(
          map((canTakePayments) => LoadOrderingSuccess({ canTakePayments })),
          catchError(() => of(LoadOrderingFailure())),
        ),
      ),
    ),
  );

  loadOrderingOnceLive$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadStorefrontSuccess),
      filter(() => this.inBrowser),
      filter(({ view }) => live(view)),
      withLatestFrom(this.store.select(orderingFeature.selectAsked)),
      filter(([, asked]) => !asked),
      map(([{ subdomain }]) => LoadOrdering({ subdomain })),
    ),
  );

  checkOut$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(CheckOut),
        withLatestFrom(this.store.select(selectCheckout)),
        exhaustMap(([, checkout]) => (checkout && this.subdomain ? this.ordering.checkOut(this.subdomain, checkout) : EMPTY)),
        tap((url) => this.browserLocation.assign(url)),
      ),
    { dispatch: false },
  );
}
