import { Signal } from '@angular/core';
import { FollowedOrder, OrderAddress } from './order';

export abstract class OrderFacade {
  abstract readonly followed: Signal<FollowedOrder>;
  abstract follow(address: OrderAddress): void;
  abstract leave(): void;
  abstract cancel(): void;
}
