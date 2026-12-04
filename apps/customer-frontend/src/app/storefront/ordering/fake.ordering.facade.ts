import { Signal, signal } from '@angular/core';
import { OrderingFacade } from './ordering.facade';

export class FakeOrderingFacade implements OrderingFacade {
  readonly takingOrders: Signal<boolean>;
  private sent = 0;

  constructor(takingOrders = false) {
    this.takingOrders = signal(takingOrders).asReadonly();
  }

  checkOut(): void {
    this.sent += 1;
  }

  checkOuts(): number {
    return this.sent;
  }
}
