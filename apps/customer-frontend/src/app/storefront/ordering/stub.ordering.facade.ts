import { Signal, signal } from '@angular/core';
import { OrderingFacade } from './ordering.facade';

export class StubOrderingFacade implements OrderingFacade {
  readonly canTakePayments: Signal<boolean>;

  constructor(canTakePayments = false) {
    this.canTakePayments = signal(canTakePayments).asReadonly();
  }
}
