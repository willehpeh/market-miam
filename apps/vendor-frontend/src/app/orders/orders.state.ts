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
  failedAt: Record<string, boolean>;
}

export const initialState: OrdersState = {
  listedAt: {},
  failedAt: {},
};

export const ordersFeature = createFeature({
  name: 'orders',
  reducer: createReducer(
    initialState,
    on(LoadTodaysOrdersSuccess, (state, { marketId, orders }) => ({
      listedAt: { ...state.listedAt, [marketId]: orders },
      failedAt: { ...state.failedAt, [marketId]: false },
    })),
    on(LoadTodaysOrdersFailure, (state, { marketId }) => ({ ...state, failedAt: { ...state.failedAt, [marketId]: true } })),
  ),
  extraSelectors: ({ selectListedAt, selectFailedAt }) => ({
    selectTodayOf: (marketId: string) => createSelector(selectListedAt, (listedAt) => listedAt[marketId] ?? []),
    selectNewOrderCountOf: (marketId: string) =>
      createSelector(selectListedAt, (listedAt) => (listedAt[marketId] ?? []).length),
    selectFailureOf: (marketId: string) => createSelector(selectFailedAt, (failedAt) => failedAt[marketId] ?? false),
  }),
});
