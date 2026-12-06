import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { ListedOrderView } from './listed-order';

export const LoadTodaysOrders = createAction('[Orders] Load Today’s Orders', props<{ marketId: string }>());
export const LoadTodaysOrdersSuccess = createAction(
  '[Orders] Load Today’s Orders Success',
  props<{ marketId: string; orders: ListedOrderView[] }>(),
);

export const LoadTodaysOrdersFailure = createAction('[Orders] Load Today’s Orders Failure', props<{ marketId: string }>());

export interface OrdersState {
  listedAt: Record<string, ListedOrderView[]>;
  unreadAt: Record<string, boolean>;
}

export const initialState: OrdersState = {
  listedAt: {},
  unreadAt: {},
};

export const ordersFeature = createFeature({
  name: 'orders',
  reducer: createReducer(
    initialState,
    on(LoadTodaysOrdersSuccess, (state, { marketId, orders }) => ({
      listedAt: { ...state.listedAt, [marketId]: orders },
      unreadAt: { ...state.unreadAt, [marketId]: false },
    })),
    on(LoadTodaysOrdersFailure, (state, { marketId }) => ({ ...state, unreadAt: { ...state.unreadAt, [marketId]: true } })),
  ),
  extraSelectors: ({ selectListedAt, selectUnreadAt }) => ({
    selectTodayAt: (marketId: string) => createSelector(selectListedAt, (listedAt) => listedAt[marketId] ?? []),
    selectUnreadAt: (marketId: string) => createSelector(selectUnreadAt, (unreadAt) => unreadAt[marketId] ?? false),
  }),
});
