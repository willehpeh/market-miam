import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { EMPTY, map, switchMap } from 'rxjs';
import { StorefrontHost } from '../../core/storefront-host';
import { Orders } from './order';
import { FollowOrder, OrderAnswered } from './order.actions';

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
        return subdomain ? this.orders.at(subdomain, address).pipe(map((order) => OrderAnswered({ order }))) : EMPTY;
      }),
    ),
  );
}
