import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrderingFacade } from './ordering.facade';
import { CheckOut, orderingFeature, selectTakingOrders } from './ordering.state';

@Injectable()
export class StoreOrderingFacade implements OrderingFacade {
  private readonly store = inject(Store);

  readonly takingOrders = this.store.selectSignal(selectTakingOrders);
  readonly unsent = this.store.selectSignal(orderingFeature.selectUnsent);
  readonly refused = this.store.selectSignal(orderingFeature.selectRefused);

  checkOut(): void {
    this.store.dispatch(CheckOut());
  }
}
