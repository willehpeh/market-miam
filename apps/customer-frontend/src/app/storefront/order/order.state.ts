import { createFeature, createReducer, on } from '@ngrx/store';
import { FollowedOrder, NOT_YET_KNOWN } from './order';
import { FollowOrder, OrderAnswered } from './order.actions';

export interface OrderState {
  followed: FollowedOrder;
}

export const initialState: OrderState = {
  followed: NOT_YET_KNOWN,
};

export const orderFeature = createFeature({
  name: 'order',
  reducer: createReducer<OrderState>(
    initialState,
    on(FollowOrder, (state): OrderState => ({ ...state, followed: NOT_YET_KNOWN })),
    on(OrderAnswered, (state, { order }): OrderState => ({ ...state, followed: order })),
  ),
});
