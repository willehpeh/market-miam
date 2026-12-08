import { Signal, signal } from '@angular/core';
import { RefusalReason } from './ordering';
import { OrderingFacade } from './ordering.facade';

export class FakeOrderingFacade implements OrderingFacade {
  readonly takingOrders: Signal<boolean>;
  private readonly failedToSend = signal(false);
  readonly unsent = this.failedToSend.asReadonly();
  private readonly refusedFor = signal<RefusalReason | null>(null);
  readonly refused = this.refusedFor.asReadonly();
  private connected = true;
  private refusal: RefusalReason | null = null;
  private readonly names: (string | undefined)[] = [];

  constructor(takingOrders = false) {
    this.takingOrders = signal(takingOrders).asReadonly();
  }

  checkOut(customerName?: string): void {
    this.names.push(customerName);
    this.failedToSend.set(!this.connected);
    this.refusedFor.set(this.refusal);
  }

  loseTheConnection(): this {
    this.connected = false;
    return this;
  }

  refuseTheOrder(reason: RefusalReason): this {
    this.refusal = reason;
    return this;
  }

  checkOuts(): number {
    return this.names.length;
  }

  checkedOutUnder(): (string | undefined)[] {
    return this.names;
  }
}
