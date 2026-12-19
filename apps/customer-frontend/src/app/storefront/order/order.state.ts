import { createFeature, createReducer, on } from '@ngrx/store';
import { cancelled, FollowedOrder, NOT_YET_KNOWN, OrderAddress } from './order';
import { FollowOrder, OrderAnswered, OrderCancelled } from './order.actions';

export interface OrderState {
  address: OrderAddress | null;
  followed: FollowedOrder;
}

export const initialState: OrderState = {
  address: null,
  followed: NOT_YET_KNOWN,
};

export const orderFeature = createFeature({
  name: 'order',
  reducer: createReducer<OrderState>(
    initialState,
    on(FollowOrder, (state, { address }): OrderState => ({ ...state, address, followed: NOT_YET_KNOWN })),
    on(OrderAnswered, (state, { order }): OrderState => ({ ...state, followed: order })),
    on(OrderCancelled, (state): OrderState => ({ ...state, followed: cancelled(state.followed) })),
  ),
});
