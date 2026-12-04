import { inject, Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, EventType, Router } from '@angular/router';
import { createEffect } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { combineLatest, filter, map, Observable, tap } from 'rxjs';
import { StorefrontHost } from '../core/storefront-host';
import { StorefrontMetadata } from './storefront-metadata';
import { storefrontFeature } from './storefront.state';

type PageShown = { address: string; indexed: boolean };

@Injectable()
export class StorefrontHeadEffects {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly metadata = inject(StorefrontMetadata);
  private readonly origin = inject(StorefrontHost).origin;

  describeEachPage$ = createEffect(
    () =>
      combineLatest([this.store.select(storefrontFeature.selectView), this.pagesShown()]).pipe(
        tap(([storefront, page]) => this.metadata.set(storefront, page.address, page.indexed)),
      ),
    { dispatch: false },
  );

  private pagesShown(): Observable<PageShown> {
    return this.router.events.pipe(
      filter((event) => event.type === EventType.NavigationEnd),
      map(() => this.router.routerState.snapshot),
      map((shown) => ({ address: this.addressOf(shown.url), indexed: this.indexed(shown.root) })),
    );
  }

  private addressOf(url: string): string {
    const path = new URL(url, this.origin).pathname;
    return path === '/' ? this.origin : `${this.origin}${path}`;
  }

  private indexed(route: ActivatedRouteSnapshot): boolean {
    return route.firstChild ? this.indexed(route.firstChild) : route.data['indexed'] !== false;
  }
}
