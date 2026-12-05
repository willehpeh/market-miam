import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { live } from '../live-status';
import { basketFeature } from '../basket/basket.state';
import { storefrontFeature } from '../storefront.state';
import { TermsOfSale } from '../cgv/terms-of-sale';
import { Checkout, RefusalReason } from './ordering';

export const LoadOrdering = createAction('[Ordering] Load Ordering', props<{ subdomain: string }>());
export const LoadOrderingSuccess = createAction('[Ordering] Load Ordering Success', props<{ canTakePayments: boolean }>());
export const LoadOrderingFailure = createAction('[Ordering] Load Ordering Failure');
export const CheckOut = createAction('[Ordering] Check Out');
export const CheckoutOpened = createAction('[Ordering] Checkout Opened', props<{ url: string }>());
export const CheckoutFailed = createAction('[Ordering] Checkout Failed', props<{ refused: RefusalReason | null }>());

export interface OrderingState {
  asked: boolean;
  canTakePayments: boolean;
  failure: { refused: RefusalReason | null } | null;
}

export const initialState: OrderingState = {
  asked: false,
  canTakePayments: false,
  failure: null,
};

export const orderingFeature = createFeature({
  name: 'ordering',
  reducer: createReducer<OrderingState>(
    initialState,
    on(LoadOrdering, (state): OrderingState => ({ ...state, asked: true })),
    on(LoadOrderingSuccess, (state, { canTakePayments }): OrderingState => ({ ...state, canTakePayments })),
    on(CheckOut, (state): OrderingState => ({ ...state, failure: null })),
    on(CheckoutFailed, (state, { refused }): OrderingState => ({ ...state, failure: { refused } })),
  ),
});

export const selectCheckout = createSelector(
  basketFeature.selectLines,
  storefrontFeature.selectFeaturedMarket,
  (lines, market): Omit<Checkout, 'acceptedTermsOfSale'> | null =>
    market
      ? {
          marketId: market.marketId,
          basket: lines.map(({ itemId, variant, quantity }) => ({ dishId: itemId, variant, quantity })),
        }
      : null,
);

export const selectTermsOfSale = createSelector(storefrontFeature.selectPublished, (published) => published && TermsOfSale.of(published));

export const selectTakingOrders = createSelector(
  storefrontFeature.selectView,
  orderingFeature.selectCanTakePayments,
  selectTermsOfSale,
  (view, canTakePayments, terms) => live(view) && canTakePayments && terms !== null,
);

export const selectUnsent = createSelector(orderingFeature.selectFailure, (failure) => failure !== null && failure.refused === null);

export const selectRefused = createSelector(orderingFeature.selectFailure, (failure) => failure?.refused ?? null);
