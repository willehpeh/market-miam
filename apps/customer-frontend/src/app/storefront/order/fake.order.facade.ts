import { signal } from '@angular/core';
import { FollowedOrder, OrderAddress } from './order';
import { OrderFacade } from './order.facade';

export class FakeOrderFacade implements OrderFacade {
  private readonly held = signal<FollowedOrder | null>(null);
  readonly followed = this.held.asReadonly();
  private readonly addresses: OrderAddress[] = [];
  private leaves = 0;

  holding(order: FollowedOrder): this {
    this.held.set(order);
    return this;
  }

  follow(address: OrderAddress): void {
    this.addresses.push(address);
  }

  leave(): void {
    this.leaves += 1;
  }

  followedAt(): OrderAddress[] {
    return this.addresses;
  }

  timesLeft(): number {
    return this.leaves;
  }
}
