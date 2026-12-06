import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { ListedOrderView } from './listed-order';

export const LoadTodaysOrders = createAction('[Orders] Load Today’s Orders', props<{ marketId: string }>());
export const LoadTodaysOrdersSuccess = createAction(
  '[Orders] Load Today’s Orders Success',
  props<{ orders: ListedOrderView[] }>(),
);

export const LoadTodaysOrdersFailure = createAction('[Orders] Load Today’s Orders Failure');

export interface OrdersState {
  today: ListedOrderView[];
  failed: boolean;
}

export const initialState: OrdersState = {
  today: [],
  failed: false,
};

export const ordersFeature = createFeature({
  name: 'orders',
  reducer: createReducer(
    initialState,
    on(LoadTodaysOrdersSuccess, (state, { orders }) => ({ ...state, today: orders, failed: false })),
    on(LoadTodaysOrdersFailure, (state) => ({ ...state, failed: true })),
  ),
});
