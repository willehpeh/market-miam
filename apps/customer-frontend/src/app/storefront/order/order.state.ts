import { createFeature, createReducer, on } from '@ngrx/store';
import { FollowedOrder } from './order';
import { OrderAnswered } from './order.actions';

export interface OrderState {
  followed: FollowedOrder | null;
}

export const initialState: OrderState = {
  followed: null,
};

export const orderFeature = createFeature({
  name: 'order',
  reducer: createReducer<OrderState>(
    initialState,
    on(OrderAnswered, (state, { order }): OrderState => ({ ...state, followed: order })),
  ),
});
