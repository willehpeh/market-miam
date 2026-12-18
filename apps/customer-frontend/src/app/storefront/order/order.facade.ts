import { Signal } from '@angular/core';
import { FollowedOrder, OrderAddress } from './order';

export abstract class OrderFacade {
  abstract readonly followed: Signal<FollowedOrder | null>;
  abstract follow(address: OrderAddress): void;
  abstract leave(): void;
}
