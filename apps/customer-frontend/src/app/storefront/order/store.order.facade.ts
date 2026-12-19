import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrderAddress } from './order';
import { CancelOrder, FollowOrder, LeaveOrder } from './order.actions';
import { OrderFacade } from './order.facade';
import { orderFeature } from './order.state';

@Injectable()
export class StoreOrderFacade implements OrderFacade {
  private readonly store = inject(Store);

  readonly followed = this.store.selectSignal(orderFeature.selectFollowed);
  readonly cancellation = this.store.selectSignal(orderFeature.selectCancellation);

  follow(address: OrderAddress): void {
    this.store.dispatch(FollowOrder({ address }));
  }

  leave(): void {
    this.store.dispatch(LeaveOrder());
  }

  cancel(): void {
    this.store.dispatch(CancelOrder());
  }
}
