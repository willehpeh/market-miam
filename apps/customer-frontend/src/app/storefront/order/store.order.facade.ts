import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrderAddress } from './order';
import { FollowOrder } from './order.actions';
import { OrderFacade } from './order.facade';
import { orderFeature } from './order.state';

@Injectable()
export class StoreOrderFacade implements OrderFacade {
  private readonly store = inject(Store);

  readonly followed = this.store.selectSignal(orderFeature.selectFollowed);

  follow(address: OrderAddress): void {
    this.store.dispatch(FollowOrder({ address }));
  }
}
