import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';

@Component({
  selector: 'app-basket-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader, RouterLink],
  template: `
    @if (storefront(); as storefront) {
      <app-back-to-storefront-header [name]="storefront.name" />
    }

    <div class="px-5 py-6 lg:px-8 lg:py-10">
      <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Votre panier</h1>
      <div class="mt-24 flex flex-col items-center gap-4 text-center">
        <i class="fa-solid fa-basket-shopping text-6xl text-muted" aria-hidden="true"></i>
        <p class="text-lg text-ink">Votre panier est vide.</p>
        <a routerLink="/" queryParamsHandling="preserve" class="btn-link-alt">Voir les plats</a>
      </div>
    </div>
  `,
})
export class BasketPage {
  protected readonly storefront = inject(StorefrontFacade).published;
}
