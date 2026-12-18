import { createFeature, createReducer, on } from '@ngrx/store';
import { FollowedOrder, NOT_YET_KNOWN } from './order';
import { OrderAnswered } from './order.actions';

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
    on(OrderAnswered, (state, { order }): OrderState => ({ ...state, followed: order })),
  ),
});
