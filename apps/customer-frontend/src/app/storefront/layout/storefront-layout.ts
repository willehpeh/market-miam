import { ChangeDetectionStrategy, Component, computed, inject, Signal } from '@angular/core';
import { isActive, Router, RouterOutlet } from '@angular/router';
import { Spinner } from '../../core/spinner';
import { BasketFacade } from '../basket/basket.facade';
import { BasketLink } from '../basket/basket-link';
import { ComingSoonPage } from '../coming-soon/coming-soon-page';
import { StorefrontFacade } from '../storefront.facade';

@Component({
  selector: 'app-storefront-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, ComingSoonPage, BasketLink, Spinner],
  template: `
    @if (storefront(); as storefront) {
      @switch (storefront.status) {
        @case ('published') {
          <main class="mx-auto min-h-dvh max-w-xl bg-surface-sunk lg:max-w-6xl">
            <router-outlet />
            @if (!onTheHome()) {
              <app-basket-link [dishCount]="basket.dishCount()" [total]="basket.total()" [holdsLines]="basket.lines().length > 0" />
            }
          </main>
        }
        @case ('coming-soon') {
          <app-coming-soon [name]="storefront.name" />
        }
      }
    } @else if (awaited()) {
      <main class="grid min-h-dvh place-items-center bg-surface-sunk p-8 text-center">
        <app-spinner label="Chargement…" />
      </main>
    } @else {
      <main class="grid min-h-dvh place-items-center bg-surface-sunk p-8 text-center">
        <p class="text-ink-soft">Boutique introuvable</p>
      </main>
    }
  `,
})
export class StorefrontLayout {
  private readonly storefronts = inject(StorefrontFacade);
  protected readonly storefront = this.storefronts.view;
  protected readonly awaited = this.storefronts.awaited;
  protected readonly basket = inject(BasketFacade);
  private readonly router = inject(Router);
  protected readonly onTheHome = computed(() => this.isAt('/')() || this.isAt('/panier')());

  private isAt(address: string): Signal<boolean> {
    return isActive(address, this.router, { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' });
  }
}
