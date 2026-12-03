import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { isActive, Router, RouterOutlet } from '@angular/router';
import { StorefrontHost } from '../../core/storefront-host';
import { BasketFacade } from '../basket/basket.facade';
import { BasketLink } from '../basket/basket-link';
import { ComingSoonPage } from '../coming-soon/coming-soon-page';
import { StorefrontFacade } from '../storefront.facade';
import { StorefrontMetadata } from '../storefront-metadata';

@Component({
  selector: 'app-storefront-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, ComingSoonPage, BasketLink],
  template: `
    @if (storefront(); as storefront) {
      @switch (storefront.status) {
        @case ('published') {
          <main class="mx-auto min-h-dvh max-w-xl bg-surface-sunk lg:max-w-6xl">
            <router-outlet />
            @if (!onBasketPage()) {
              <app-basket-link [dishCount]="basket.dishCount()" [total]="basket.total()" />
            }
          </main>
        }
        @case ('coming-soon') {
          <app-coming-soon [name]="storefront.name" />
        }
      }
    } @else {
      <main class="grid min-h-dvh place-items-center bg-surface-sunk p-8 text-center">
        <p class="text-ink-soft">Boutique introuvable</p>
      </main>
    }
  `,
})
export class StorefrontLayout {
  protected readonly storefront = inject(StorefrontFacade).view;
  protected readonly basket = inject(BasketFacade);
  protected readonly onBasketPage = isActive('/panier', inject(Router), {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  });

  constructor() {
    const metadata = inject(StorefrontMetadata);
    const origin = inject(StorefrontHost).origin;
    effect(() => metadata.set(this.storefront(), origin));
  }
}
