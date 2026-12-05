import { inject, Injectable, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrderingFacade } from './ordering.facade';
import { CheckOut, selectTakingOrders } from './ordering.state';

@Injectable()
export class StoreOrderingFacade implements OrderingFacade {
  private readonly store = inject(Store);

  readonly takingOrders = this.store.selectSignal(selectTakingOrders);
  readonly unsent = signal(false).asReadonly();

  checkOut(): void {
    this.store.dispatch(CheckOut());
  }
}
