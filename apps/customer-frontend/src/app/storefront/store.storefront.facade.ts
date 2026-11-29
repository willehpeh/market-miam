import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { StorefrontHost } from '../core/storefront-host';
import { StorefrontFacade } from './storefront.facade';
import { LoadStorefront, selectView, storefrontFeature } from './storefront.state';

@Injectable()
export class StoreStorefrontFacade implements StorefrontFacade {
  private readonly store = inject(Store);
  private readonly subdomain = inject(StorefrontHost).subdomain;
  private readonly loading = this.store.selectSignal(storefrontFeature.selectLoading);

  readonly view = this.store.selectSignal(selectView);

  load(): void {
    if (this.subdomain && this.view() === null && !this.loading()) {
      this.store.dispatch(LoadStorefront({ subdomain: this.subdomain }));
    }
  }
}
