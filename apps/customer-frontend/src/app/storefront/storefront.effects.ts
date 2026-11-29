import { DOCUMENT, inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, EMPTY, filter, fromEvent, interval, map, merge, of, switchMap } from 'rxjs';
import { live } from './live-status';
import { toViewModel } from './storefront-view-model';
import { Storefronts } from './storefronts';
import { LoadStorefront, LoadStorefrontFailure, LoadStorefrontSuccess } from './storefront.state';

const LIVE_REFRESH_MS = 60_000;

@Injectable()
export class StorefrontEffects {
  private readonly actions$ = inject(Actions);
  private readonly storefronts = inject(Storefronts);
  private readonly document = inject(DOCUMENT);
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  loadStorefront$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadStorefront),
      switchMap(({ subdomain }) =>
        this.storefronts.at(subdomain).pipe(
          map((storefront) => LoadStorefrontSuccess({ subdomain, storefront })),
          catchError(() => of(LoadStorefrontFailure())),
        ),
      ),
    ),
  );

  refreshWhileLive$ = createEffect(() =>
    this.inBrowser
      ? this.actions$.pipe(
          ofType(LoadStorefrontSuccess),
          switchMap(({ subdomain, storefront }) =>
            live(toViewModel(storefront))
              ? merge(interval(LIVE_REFRESH_MS), fromEvent(this.document, 'visibilitychange')).pipe(
                  filter(() => this.document.visibilityState === 'visible'),
                  map(() => LoadStorefront({ subdomain })),
                )
              : EMPTY,
          ),
        )
      : EMPTY,
  );
}
