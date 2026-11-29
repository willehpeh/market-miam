import { Injectable, signal } from '@angular/core';
import { OrderingFacade } from './ordering.facade';

@Injectable()
export class FakeOrderingFacade implements OrderingFacade {
  readonly canTakePayments = signal(false);
}
