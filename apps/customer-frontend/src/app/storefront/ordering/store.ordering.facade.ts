import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrderingFacade } from './ordering.facade';
import { orderingFeature } from './ordering.state';

@Injectable()
export class StoreOrderingFacade implements OrderingFacade {
  private readonly store = inject(Store);

  readonly canTakePayments = this.store.selectSignal(orderingFeature.selectCanTakePayments);
}
