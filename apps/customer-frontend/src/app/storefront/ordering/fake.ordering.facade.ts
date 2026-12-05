import { Signal, signal } from '@angular/core';
import { OrderingFacade } from './ordering.facade';

export class FakeOrderingFacade implements OrderingFacade {
  readonly takingOrders: Signal<boolean>;
  private readonly failedToSend = signal(false);
  readonly unsent = this.failedToSend.asReadonly();
  private connected = true;
  private refusal: 'sold-out' | null = null;
  private sent = 0;

  constructor(takingOrders = false) {
    this.takingOrders = signal(takingOrders).asReadonly();
  }

  checkOut(): void {
    this.sent += 1;
    this.failedToSend.set(!this.connected);
  }

  loseTheConnection(): this {
    this.connected = false;
    return this;
  }

  refuseTheOrder(reason: 'sold-out'): this {
    this.refusal = reason;
    return this;
  }

  checkOuts(): number {
    return this.sent;
  }
}
