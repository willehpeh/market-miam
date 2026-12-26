import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { Feeds } from '../core/feeds';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { MarketPricesFacade } from '../market-prices/market-prices.facade';
import { DishMarketPrices } from '../market-prices/dish-market-price';
import { SellingRecordFacade } from '../selling-record/selling-record.facade';
import { pile, PileName } from '../selling-record/pile';
import { MarketDayFacade } from './market-day.facade';
import { MenuChoice } from './menu-choice';
import { Dish } from '../catalogue/dish';
import { NamedFormat, Pricing } from '../catalogue/pricing';
import { ClosedNotice } from './closed-notice';
import { ReopenStand } from './reopen-stand';

const TONES: Record<PileName, string> = {
  'Souvent épuisé ici': 'font-bold text-warn',
  'Se vend bien ici': 'font-bold text-success',
  'Se vend moins bien ici': 'font-bold text-danger',
  'Ventes variables ici': 'text-muted',
  'Pas encore assez de bilans': 'text-muted',
};

@Component({
  selector: 'mm-menu-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, ClosedNotice, ReopenStand, RouterLink, Spinner],
  template: `
    <mm-card [back]="back()">
      @if (feeds.loading() || record.loading()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Chargement du marché…" />
        </div>
      } @else if (feeds.failed()) {
        <p class="text-sm text-ink-soft">Le menu n'a pas pu être chargé.</p>
        <button type="button" class="mt-4" (click)="load()">Réessayer</button>
      } @else if (day(); as marketDay) {
        <h1 class="text-xl leading-tight">{{ marketDay.label() }}</h1>
        <p class="mt-3 text-sm text-ink-soft">{{ marketDay.marketName() }}</p>
        <a
          [routerLink]="['/dashboard/market-prices', marketId]"
          class="mt-1 inline-block text-sm font-bold text-brand no-underline"
        >
          Tarifs de ce marché →
        </a>

        @if (marketDay.isClosed()) {
          <mm-closed-notice />
          <mm-reopen-stand (reopen)="reopenStand()" />
        } @else {
          <ul class="mt-6 space-y-3">
            @for (item of items(); track item.itemId) {
              <li class="relative rounded-card border border-line bg-surface">
                <label class="flex items-center gap-3 p-3">
                  <input
                    type="checkbox"
                    class="size-5 shrink-0"
                    [checked]="item.chosen"
                    (change)="toggle(item.itemId)"
                  />
                  <span class="min-w-0 flex-1 break-words font-bold text-ink">{{ item.name }}</span>
                  @if (item.atMarketPrice) {
                    <span class="absolute -top-2 right-3 bg-surface px-1.5 text-xs font-bold text-brand">
                      Tarif marché
                    </span>
                  }
                  <span class="shrink-0 text-sm text-muted">{{ item.severalFormats ? 'dès ' : '' }}{{ item.priceLabel }}</span>
                </label>
                @if (item.pile) {
                  <p class="-mt-1 pb-3 pl-11 pr-3 text-xs {{ item.pileTone }}">{{ item.pile }}</p>
                }
                @if (item.chosen && item.formats.length) {
                  <ul role="group" [attr.aria-label]="'Formats de ' + item.name" class="border-t border-line py-1 pl-11 pr-3">
                    @for (format of item.formats; track format.id) {
                      <li>
                        <label class="flex min-h-11 items-center gap-3">
                          <input type="checkbox" class="size-5 shrink-0" [checked]="format.offered" (change)="toggleFormat(item.dish, format.id)" />
                          <span class="min-w-0 flex-1 break-words text-ink">{{ format.name }}</span>
                          <span class="shrink-0 text-sm text-muted">{{ format.priceLabel }}</span>
                        </label>
                      </li>
                    }
                  </ul>
                }
              </li>
            } @empty {
              <li class="text-sm text-ink-soft">Votre carte est vide pour l'instant.</li>
            }
          </ul>

          <button type="button" class="mt-6 flex w-full max-w-xs mx-auto justify-center" (click)="save()">
            Enregistrer
          </button>
        }
      } @else {
        <p class="text-sm text-ink-soft">Ce marché n'est plus programmé.</p>
        <a routerLink="/dashboard" class="mt-4 inline-block font-bold text-brand no-underline">
          Retour au tableau de bord
        </a>
      }
    </mm-card>
  `,
})
export class MenuEditor {
  private readonly marketDays = inject(MarketDayFacade);
  private readonly catalogue = inject(CatalogueFacade);
  private readonly prices = inject(MarketPricesFacade);
  protected readonly record = inject(SellingRecordFacade);
  private readonly route = inject(ActivatedRoute);

  readonly marketId = this.route.snapshot.paramMap.get('marketId') ?? '';
  readonly date = this.route.snapshot.paramMap.get('date') ?? '';

  protected readonly feeds = Feeds.of(this.marketDays, this.catalogue, this.prices);

  readonly day = computed(() => this.marketDays.days().find((day) => day.isOn(this.marketId, this.date)));

  readonly back = computed(() =>
    this.day()?.hasLiveScreen() ? `/dashboard/market/${this.marketId}/${this.date}/live` : '/dashboard',
  );

  private readonly touched = signal<MenuChoice | null>(null);
  private readonly choice = computed(() => this.touched() ?? this.day()?.menuChoice() ?? MenuChoice.of([]));

  private readonly marketPrices = this.prices.pricesFor(this.marketId);

  private readonly bilans = this.record.bilansFor(this.marketId);

  readonly items = computed(() => {
    const bilans = this.bilans();
    return this.catalogue.items().map((dish) => {
      const pileName = pile(bilans[dish.itemId()] ?? []);
      const market = DishMarketPrices.read(this.marketPrices()[dish.itemId()]);
      const chosen = this.choice().includes(dish.itemId());
      const ticked = chosen ? this.choice().formatsOfferedOf(dish) : dish.variants();
      const quoted = ticked.length ? Pricing.byVariant(ticked.map((variant) => NamedFormat.of(variant))) : dish.pricing();
      const cheapest = quoted.cheapestAt(market);
      return {
        dish,
        itemId: dish.itemId(),
        name: dish.name(),
        priceLabel: cheapest.priceForMarket(market).label(),
        severalFormats: quoted.formats().length > 1,
        atMarketPrice: cheapest.setByMarket(market),
        pile: pileName,
        pileTone: pileName ? TONES[pileName] : '',
        chosen,
        formats: dish.variants().map((variant) => ({
          id: variant.id,
          name: variant.name,
          offered: this.choice().offers(dish.itemId(), variant.id),
          priceLabel: NamedFormat.of(variant).priceForMarket(market).label(),
        })),
      };
    });
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.feeds.load();
    this.record.load();
  }

  toggle(itemId: string): void {
    this.touched.set(this.choice().withDishToggled(itemId));
  }

  protected toggleFormat(dish: Dish, variantId: string): void {
    this.touched.set(this.choice().withFormatToggled(dish, variantId));
  }

  reopenStand(): void {
    this.marketDays.reopen(this.marketId, this.date);
  }

  save(): void {
    this.marketDays.setMenu(this.marketId, this.date, this.choice().itemIds(), this.choice().leftOffVariantIds());
  }
}
