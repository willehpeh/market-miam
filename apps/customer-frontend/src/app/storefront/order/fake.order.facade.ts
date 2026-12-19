import { signal } from '@angular/core';
import { Cancellation, FollowedOrder, NOT_YET_KNOWN, OrderAddress } from './order';
import { OrderFacade } from './order.facade';

export class FakeOrderFacade implements OrderFacade {
  private readonly held = signal<FollowedOrder>(NOT_YET_KNOWN);
  readonly followed = this.held.asReadonly();
  private readonly cancelling = signal<Cancellation>('idle');
  readonly cancellation = this.cancelling.asReadonly();
  private readonly addresses: OrderAddress[] = [];
  private leaves = 0;
  private cancels = 0;

  holding(order: FollowedOrder): this {
    this.held.set(order);
    return this;
  }

  cancelIs(cancellation: Cancellation): this {
    this.cancelling.set(cancellation);
    return this;
  }

  follow(address: OrderAddress): void {
    this.addresses.push(address);
  }

  leave(): void {
    this.leaves += 1;
  }

  cancel(): void {
    this.cancels += 1;
  }

  timesCancelled(): number {
    return this.cancels;
  }

  followedAt(): OrderAddress[] {
    return this.addresses;
  }

  timesLeft(): number {
    return this.leaves;
  }
}
