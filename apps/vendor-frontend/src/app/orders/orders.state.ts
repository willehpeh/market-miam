import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { ListedOrderView } from './listed-order';

export const LoadTodaysOrders = createAction('[Orders] Load Today’s Orders', props<{ marketId: string }>());
export const LoadTodaysOrdersSuccess = createAction(
  '[Orders] Load Today’s Orders Success',
  props<{ orders: ListedOrderView[] }>(),
);

export interface OrdersState {
  today: ListedOrderView[];
}

export const initialState: OrdersState = {
  today: [],
};

export const ordersFeature = createFeature({
  name: 'orders',
  reducer: createReducer(
    initialState,
    on(LoadTodaysOrdersSuccess, (_, { orders }) => ({ today: orders })),
  ),
});
