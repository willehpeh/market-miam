import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { live } from '../live-status';
import { storefrontFeature } from '../storefront.state';

export const LoadOrdering = createAction('[Ordering] Load Ordering', props<{ subdomain: string }>());
export const LoadOrderingSuccess = createAction('[Ordering] Load Ordering Success', props<{ canTakePayments: boolean }>());
export const LoadOrderingFailure = createAction('[Ordering] Load Ordering Failure');

export interface OrderingState {
  asked: boolean;
  canTakePayments: boolean;
}

export const initialState: OrderingState = {
  asked: false,
  canTakePayments: false,
};

export const orderingFeature = createFeature({
  name: 'ordering',
  reducer: createReducer<OrderingState>(
    initialState,
    on(LoadOrdering, (state): OrderingState => ({ ...state, asked: true })),
    on(LoadOrderingSuccess, (state, { canTakePayments }): OrderingState => ({ ...state, canTakePayments })),
  ),
});

export const selectTakingOrders = createSelector(
  storefrontFeature.selectView,
  orderingFeature.selectCanTakePayments,
  (view, canTakePayments) => live(view) && canTakePayments,
);
