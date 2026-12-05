import { Signal, signal } from '@angular/core';
import { OrderingFacade } from './ordering.facade';

export class FakeOrderingFacade implements OrderingFacade {
  readonly takingOrders: Signal<boolean>;
  private sent = 0;
  private connected = true;

  constructor(takingOrders = false) {
    this.takingOrders = signal(takingOrders).asReadonly();
  }

  checkOut(): void {
    this.sent += 1;
  }

  loseTheConnection(): this {
    this.connected = false;
    return this;
  }

  checkOuts(): number {
    return this.sent;
  }
}
