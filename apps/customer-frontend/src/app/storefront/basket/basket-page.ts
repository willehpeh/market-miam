import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorefrontFacade } from '../storefront.facade';

@Component({
  selector: 'app-basket-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <main class="mx-auto min-h-dvh max-w-xl bg-surface-sunk lg:max-w-6xl">
      <header class="flex items-center gap-3 bg-surface px-5 py-4 lg:px-8">
        @if (storefront(); as storefront) {
          <a routerLink="/" queryParamsHandling="preserve" class="flex min-w-0 items-center gap-2 font-bold text-brand">
            <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
            <span class="truncate">{{ storefront.name }}</span>
          </a>
        }
        <img src="logo-transparent.png" alt="Market Miam" class="ml-auto h-6 w-auto" />
      </header>

      <div class="px-5 py-6 lg:px-8 lg:py-10">
        <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Votre panier</h1>
        <div class="mt-24 flex flex-col items-center gap-4 text-center">
          <i class="fa-solid fa-basket-shopping text-6xl text-muted" aria-hidden="true"></i>
          <p class="text-lg text-ink">Votre panier est vide.</p>
          <a routerLink="/" queryParamsHandling="preserve" class="btn-link-alt">Voir les plats</a>
        </div>
      </div>
    </main>
  `,
})
export class BasketPage {
  protected readonly storefront = inject(StorefrontFacade).view;

  constructor() {
    inject(StorefrontFacade).load();
  }
}
