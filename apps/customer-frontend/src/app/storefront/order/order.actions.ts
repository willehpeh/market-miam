import { createAction, props } from '@ngrx/store';
import { FollowedOrder, OrderAddress } from './order';

export const FollowOrder = createAction('[Order] Follow Order', props<{ address: OrderAddress }>());
export const LeaveOrder = createAction('[Order] Leave Order');
export const OrderAnswered = createAction('[Order] Order Answered', props<{ order: FollowedOrder }>());
