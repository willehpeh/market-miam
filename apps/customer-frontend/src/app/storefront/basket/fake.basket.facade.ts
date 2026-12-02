import { computed, signal } from '@angular/core';
import { featuredMarket, ItemViewModel, StorefrontViewModel } from '../storefront-view-model';
import { Basket } from './basket';
import { BasketFacade } from './basket.facade';
import { BasketLine } from './basket-line';

export class FakeBasketFacade implements BasketFacade {
  private readonly lines = signal<BasketLine[]>([]);
  private readonly basket = computed(() => new Basket(this.lines()));
  readonly dishCount = computed(() => this.basket().dishCount());
  readonly total = computed(() => this.basket().total(this.menu));

  constructor(private readonly menu: ItemViewModel[] = []) {}

  add(line: BasketLine): void {
    this.lines.update((lines) => [...lines, line]);
  }

  ordersStop(): void {
    this.lines.set([]);
  }
}

export function basketFor(storefront: StorefrontViewModel | null): FakeBasketFacade {
  return new FakeBasketFacade(featuredMarket(storefront)?.items ?? []);
}
