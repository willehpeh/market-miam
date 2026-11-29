import { Signal, signal } from '@angular/core';
import { OrderingFacade } from './ordering.facade';

export class StubOrderingFacade implements OrderingFacade {
  readonly takingOrders: Signal<boolean>;

  constructor(takingOrders = false) {
    this.takingOrders = signal(takingOrders).asReadonly();
  }
}
