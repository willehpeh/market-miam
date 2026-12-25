import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrderingFacade } from './ordering.facade';
import { CheckOut } from './ordering.actions';
import { selectPaused, selectRefused, selectTakingOrders, selectUnsentBecause } from './ordering.state';

@Injectable()
export class StoreOrderingFacade implements OrderingFacade {
  private readonly store = inject(Store);

  readonly takingOrders = this.store.selectSignal(selectTakingOrders);
  readonly unsentBecause = this.store.selectSignal(selectUnsentBecause);
  readonly refused = this.store.selectSignal(selectRefused);
  readonly paused = this.store.selectSignal(selectPaused);

  checkOut(customerName?: string): void {
    this.store.dispatch(CheckOut({ customerName }));
  }
}
