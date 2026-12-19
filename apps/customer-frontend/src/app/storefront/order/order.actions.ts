import { createAction, props } from '@ngrx/store';
import { FollowedOrder, OrderAddress } from './order';

export const FollowOrder = createAction('[Order] Follow Order', props<{ address: OrderAddress }>());
export const LeaveOrder = createAction('[Order] Leave Order');
export const CancelOrder = createAction('[Order] Cancel Order');
export const OrderCancelled = createAction('[Order] Order Cancelled');
export const CancelTooLate = createAction('[Order] Cancel Too Late');
export const CancelNotSent = createAction('[Order] Cancel Not Sent');
export const OrderAnswered = createAction('[Order] Order Answered', props<{ order: FollowedOrder }>());
