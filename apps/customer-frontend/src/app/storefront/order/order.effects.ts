import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { EMPTY, interval, map, startWith, switchMap, takeWhile } from 'rxjs';
import { StorefrontHost } from '../../core/storefront-host';
import { changesOnItsOwn, Orders } from './order';
import { FollowOrder, OrderAnswered } from './order.actions';

const ASK_AGAIN_MS = 30_000;

@Injectable()
export class OrderEffects {
  private readonly actions$ = inject(Actions);
  private readonly orders = inject(Orders);
  private readonly subdomain = inject(StorefrontHost).subdomain;

  followOrder$ = createEffect(() =>
    this.actions$.pipe(
      ofType(FollowOrder),
      switchMap(({ address }) => {
        const subdomain = this.subdomain;
        return subdomain
          ? interval(ASK_AGAIN_MS).pipe(
              startWith(0),
              switchMap(() => this.orders.at(subdomain, address)),
              takeWhile(changesOnItsOwn, true),
              map((order) => OrderAnswered({ order })),
            )
          : EMPTY;
      }),
    ),
  );
}
