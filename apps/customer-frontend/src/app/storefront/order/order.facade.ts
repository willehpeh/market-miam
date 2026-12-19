import { Signal } from '@angular/core';
import { Cancellation, FollowedOrder, OrderAddress } from './order';

export abstract class OrderFacade {
  abstract readonly followed: Signal<FollowedOrder>;
  abstract readonly cancellation: Signal<Cancellation>;
  abstract follow(address: OrderAddress): void;
  abstract leave(): void;
  abstract cancel(): void;
}
