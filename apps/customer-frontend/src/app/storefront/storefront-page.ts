import { BasketEmptied } from './basket/basket-emptied';
import { BasketLink } from './basket/basket-link';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { StorefrontFacade } from './storefront.facade';
import { featuredMarket } from './storefront-view-model';
import { OrderingFacade } from './ordering/ordering.facade';
import { BasketFacade } from './basket/basket.facade';
import { StorefrontHero } from './layout/storefront-hero';
import { ItemSheet } from './items/item-sheet';
import { MarketRow } from './markets/market-row';
import { ItemRow } from './items/item-row';
import { StorefrontStatus } from './layout/storefront-status';
import { storefrontStatus } from './storefront-status';
import { StorefrontFooter } from './layout/storefront-footer';

@Component({
  selector: 'app-storefront-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BasketLink, RouterLink, RouterOutlet, StorefrontHero, StorefrontStatus, ItemSheet, ItemRow, MarketRow, StorefrontFooter, BasketEmptied],
  template: `
    @if (storefront(); as storefront) {
      <div class="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-10 lg:px-8 lg:pb-10">
        <app-storefront-hero [coverReference]="storefront.coverReference" [name]="storefront.name">
          <header heroBar class="relative flex items-center gap-3 bg-surface/50 px-5 py-4 backdrop-blur-[6px] lg:px-8">
            <img src="logo-transparent.png" alt="Market Miam" class="h-6 w-auto" />
          </header>
          <div class="relative lg:col-start-2 lg:row-start-2 lg:mt-10 lg:flex lg:flex-col lg:gap-4">
            <app-storefront-status class="bg-surface/78 px-5 py-4 lg:rounded-card lg:bg-surface lg:shadow-soft" [status]="status()" />
            <app-basket-link docksOnDesktop [dishCount]="basket.dishCount()" [total]="basket.total()" [hasLines]="basket.lines().length > 0" />
          </div>
        </app-storefront-hero>

        <div class="lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:mt-10">
          <app-basket-emptied class="block px-5 lg:px-0" />

          <!-- The day's offering is the page: what a customer can buy at the next market.
               The carte, everything ever made, is one tap away below it. -->
          @if (nextMarket(); as market) {
            @if (market.items.length) {
              <section class="bg-surface px-5 lg:rounded-card lg:shadow-soft">
                <!-- aria-live on the list only (decision 20): the refresh greys rows with no
                     user action, and scoping it wider would re-announce everything around them. -->
                <ul aria-label="Au menu" aria-live="polite" class="lg:grid lg:grid-cols-2 lg:gap-x-10">
                  @for (item of market.items; track item.itemId) {
                    <li class="border-b border-line">
                      <app-item-row [item]="item" [inBasket]="inBasket().get(item.itemId)" [orderable]="takingOrders()" (chosen)="sheet.open($event)" />
                    </li>
                  }
                </ul>
                @if (storefront.vatExempt && featuredPriced()) {
                  <p class="py-3 text-sm text-ink-soft">TVA non applicable, art. 293 B du CGI.</p>
                }
              </section>
            }
          }

          <section class="mt-6 bg-surface lg:rounded-card lg:shadow-soft">
            @if (storefront.description) {
              <!-- pre-line, not pre-wrap: honours the paragraph breaks a vendor typed
                   without also preserving stray runs of spaces from a paste. -->
              <p class="whitespace-pre-line border-b border-line px-5 py-4 text-ink-soft">{{ storefront.description }}</p>
            }
            <!-- The carte has its own page: this one answers "should I go", the carte
                 answers "what can they make". -->
            <a routerLink="/carte" queryParamsHandling="preserve" class="flex items-center gap-4 px-5 py-4 no-underline">
              <span class="min-w-0 flex-1">
                <span class="block font-bold text-ink">Notre carte</span>
                <span class="block text-sm text-ink-soft">Tous les plats que nous préparons</span>
              </span>
              <i class="fa-solid fa-chevron-right text-line-strong" aria-hidden="true"></i>
            </a>
          </section>
        </div>

        @if (followingMarkets().length) {
          <aside class="mt-6 bg-surface px-5 pt-4 lg:col-start-2 lg:row-start-3 lg:mt-6 lg:rounded-card lg:shadow-soft">
            <h2 id="later-markets" class="kicker">Marchés suivants</h2>
            <ul aria-labelledby="later-markets" class="mt-2">
              @for (market of followingMarkets(); track market.date + market.marketName) {
                <li class="border-t border-line first:border-t-0"><app-market-row [market]="market" /></li>
              }
            </ul>
          </aside>
        }
      </div>

      <app-item-sheet
        #sheet
        [items]="nextMarket()?.items ?? []"
        [takingOrders]="takingOrders()"
        [lines]="basket.lines()"
        [total]="basket.total()"
        (added)="basket.add($event)"
        (changed)="basket.change($event)"
      />

      <router-outlet />

      <app-storefront-footer [name]="storefront.name" [phone]="storefront.phone" [mentionsLegales]="!!storefront.editeur" />
      @if (basket.lines().length) {
        <div class="h-24 lg:hidden"></div>
      }

    }
  `,
})
export class StorefrontPage {
  // Read from the store: while the vendor is live, its refreshes land here without a
  // navigation (decision 8).
  protected readonly storefront = inject(StorefrontFacade).published;
  protected readonly takingOrders = inject(OrderingFacade).takingOrders;
  protected readonly basket = inject(BasketFacade);

  // Cancelled days are not skipped, unlike the vendor's card: a customer heading out needs
  // to know the next market is off more than they need the one after it.
  protected readonly nextMarket = computed(() => featuredMarket(this.storefront()));
  // The list is whatever comes after the card above it. Repeating the promoted day was the
  // earlier rule, from when a long carte separated the two and the featured card carried a
  // menu; with the carte a single button, the same market reads twice in one screen.
  protected readonly followingMarkets = computed(() => this.storefront()?.upcomingMarkets.slice(1) ?? []);
  protected readonly status = computed(() => storefrontStatus(this.storefront()?.upcomingMarkets ?? [], this.takingOrders()));
  protected readonly inBasket = computed(() => {
    const inBasket = new Map<string, number>();
    for (const line of this.basket.lines()) {
      inBasket.set(line.itemId, (inBasket.get(line.itemId) ?? 0) + line.quantity);
    }
    return inBasket;
  });
  protected readonly featuredPriced = computed(() => !!this.nextMarket()?.items.some((item) => item.price.label()));
}
