import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, EMPTY, filter, fromEvent, interval, map, merge, Observable, startWith, switchMap, takeUntil, withLatestFrom } from 'rxjs';
import { StorefrontHost } from '../../core/storefront-host';
import { changesOnItsOwn, FollowedOrder, givenUpAfter, OrderAddress, Orders } from './order';
import { FollowOrder, LeaveOrder, OrderAnswered } from './order.actions';
import { orderFeature } from './order.state';

const ASK_AGAIN_MS = 30_000;

@Injectable()
export class OrderEffects {
  private readonly actions$ = inject(Actions);
  private readonly orders = inject(Orders);
  private readonly store = inject(Store);
  private readonly document = inject(DOCUMENT);
  private readonly subdomain = inject(StorefrontHost).subdomain;

  followOrder$ = createEffect(() =>
    this.actions$.pipe(
      ofType(FollowOrder),
      switchMap(({ address }) => {
        const subdomain = this.subdomain;
        return subdomain ? this.answersFor(subdomain, address).pipe(takeUntil(this.actions$.pipe(ofType(LeaveOrder)))) : EMPTY;
      }),
      map((order) => OrderAnswered({ order })),
    ),
  );

  private answersFor(subdomain: string, address: OrderAddress): Observable<FollowedOrder> {
    const followedAt = Date.now();
    return merge(this.whileItChangesOnItsOwn(), this.backInView()).pipe(
      startWith(null),
      switchMap(() => this.orders.at(subdomain, address).pipe(catchError(() => EMPTY))),
      map((order) => givenUpAfter(order, Date.now() - followedAt)),
    );
  }

  private whileItChangesOnItsOwn(): Observable<unknown> {
    return interval(ASK_AGAIN_MS).pipe(
      withLatestFrom(this.store.select(orderFeature.selectFollowed)),
      filter(([, followed]) => followed === null || changesOnItsOwn(followed)),
    );
  }

  private backInView(): Observable<unknown> {
    return fromEvent(this.document, 'visibilitychange').pipe(filter(() => this.document.visibilityState === 'visible'));
  }
}
