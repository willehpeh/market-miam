import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, EMPTY, exhaustMap, filter, from, map, of, switchMap, tap, withLatestFrom } from 'rxjs';
import { BrowserLocation } from '../../core/browser-location';
import { StorefrontHost } from '../../core/storefront-host';
import { live } from '../live-status';
import { LoadStorefront, LoadStorefrontSuccess } from '../storefront.state';
import { CheckoutFailure, Ordering } from './ordering';
import { CheckOut, CheckoutFailed, CheckoutOpened, LoadOrdering, LoadOrderingFailure, LoadOrderingSuccess } from './ordering.actions';
import { orderingFeature, selectCheckout, selectTermsOfSale } from './ordering.state';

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

  checkOut$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CheckOut),
      withLatestFrom(this.store.select(selectCheckout), this.store.select(selectTermsOfSale)),
      exhaustMap(([{ customerName }, checkout, terms]) => {
        const subdomain = this.subdomain;
        return checkout && terms && subdomain
          ? from(terms.fingerprint()).pipe(
              switchMap((acceptedTermsOfSale) => this.ordering.checkOut(subdomain, { ...checkout, acceptedTermsOfSale, customerName })),
              map((url) => CheckoutOpened({ url })),
              catchError(({ refused, unsentBecause }: CheckoutFailure) => of(CheckoutFailed({ refused, unsentBecause }))),
            )
          : EMPTY;
      }),
    ),
  );

  reloadStorefrontOnceRefused$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CheckoutFailed),
      filter(({ refused }) => refused !== null),
      map(() => this.subdomain),
      filter((subdomain) => subdomain !== null),
      map((subdomain) => LoadStorefront({ subdomain })),
    ),
  );

  goToCheckout$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(CheckoutOpened),
        tap(({ url }) => this.browserLocation.assign(url)),
      ),
    { dispatch: false },
  );
}
