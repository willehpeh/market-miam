import { createFeature, createReducer, on } from '@ngrx/store';
import { Cancellation, cancelled, FollowedOrder, NOT_YET_KNOWN, OrderAddress } from './order';
import { CancelNotSent, CancelOrder, CancelTooLate, FollowOrder, OrderAnswered, OrderCancelled } from './order.actions';

export interface OrderState {
  address: OrderAddress | null;
  followed: FollowedOrder;
  cancellation: Cancellation;
}

export const initialState: OrderState = {
  address: null,
  followed: NOT_YET_KNOWN,
  cancellation: 'idle',
};

export const orderFeature = createFeature({
  name: 'order',
  reducer: createReducer<OrderState>(
    initialState,
    on(FollowOrder, (state, { address }): OrderState => ({ ...state, address, followed: NOT_YET_KNOWN, cancellation: 'idle' })),
    on(OrderAnswered, (state, { order }): OrderState => ({ ...state, followed: order })),
    on(CancelOrder, (state): OrderState => ({ ...state, cancellation: 'sending' })),
    on(CancelTooLate, (state): OrderState => ({ ...state, cancellation: 'too-late' })),
    on(CancelNotSent, (state): OrderState => ({ ...state, cancellation: 'not-sent' })),
    on(OrderCancelled, (state): OrderState => ({ ...state, followed: cancelled(state.followed), cancellation: 'idle' })),
  ),
});
