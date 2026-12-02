import { computed, signal } from '@angular/core';
import { Euros } from '../../core/euros';
import { ItemViewModel, StorefrontViewModel } from '../storefront-view-model';
import { BasketFacade } from './basket.facade';
import { BasketLine } from './basket-line';

export class FakeBasketFacade implements BasketFacade {
  private readonly lines = signal<BasketLine[]>([]);
  readonly dishCount = computed(() => this.lines().reduce((count, line) => count + line.quantity, 0));
  readonly total = computed(() =>
    Euros.ofCents(this.lines().reduce((cents, line) => cents + this.priceOf(line.itemId) * line.quantity, 0)),
  );

  constructor(private readonly menu: ItemViewModel[] = []) {}

  add(itemId: string, quantity: number): void {
    this.lines.update((lines) => [...lines, { itemId, quantity }]);
  }

  private priceOf(itemId: string): number {
    return this.menu.find((dish) => dish.itemId === itemId)?.price ?? 0;
  }
}

export function basketFor(storefront: StorefrontViewModel | null): FakeBasketFacade {
  return new FakeBasketFacade(storefront?.status === 'published' ? (storefront.upcomingMarkets[0]?.items ?? []) : []);
}
