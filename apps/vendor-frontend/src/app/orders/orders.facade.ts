import { Signal } from '@angular/core';
import { ListedOrderView } from './listed-order';

export abstract class OrdersFacade {
  abstract readonly today: Signal<ListedOrderView[]>;
  abstract readonly failed: Signal<boolean>;

  abstract load(marketId: string): void;
}
