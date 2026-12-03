import { computed, signal } from '@angular/core';
import { featuredMarket, ItemViewModel, StorefrontViewModel } from '../storefront-view-model';
import { Basket } from './basket';
import { BasketFacade } from './basket.facade';
import { BasketLine } from './basket-line';
import { PricedLine } from './priced-line';

export class FakeBasketFacade implements BasketFacade {
  private readonly added = signal<BasketLine[]>([]);
  private readonly basket = computed(() => new Basket(this.added()));
  readonly dishCount = computed(() => this.basket().dishCount());
  readonly total = computed(() => this.basket().total(this.menu));
  readonly lines = signal<PricedLine[]>([]).asReadonly();

  constructor(private readonly menu: ItemViewModel[] = []) {}

  add(line: BasketLine): void {
    this.added.update((lines) => [...lines, line]);
  }

  ordersStop(): void {
    this.added.set([]);
  }
}

export function basketFor(storefront: StorefrontViewModel | null): FakeBasketFacade {
  return new FakeBasketFacade(featuredMarket(storefront)?.items ?? []);
}
