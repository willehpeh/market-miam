import { createFeature, createReducer, createSelector, on } from '@ngrx/store';
import { live } from '../live-status';
import { basketFeature } from '../basket/basket.state';
import { storefrontFeature } from '../storefront.state';
import { TermsOfSale } from '../cgv/terms-of-sale';
import { Checkout, RefusalReason, UnsentCause } from './ordering';
import { CheckOut, CheckoutFailed, LoadOrdering, LoadOrderingSuccess } from './ordering.actions';

export interface OrderingState {
  asked: boolean;
  canTakePayments: boolean;
  failure: { refused: RefusalReason | null; unsentBecause: UnsentCause | null } | null;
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
    on(CheckoutFailed, (state, { refused, unsentBecause }): OrderingState => ({ ...state, failure: { refused, unsentBecause } })),
  ),
});

export const selectCheckout = createSelector(
  basketFeature.selectLines,
  storefrontFeature.selectFeaturedMarket,
  (lines, market): Omit<Checkout, 'acceptedTermsOfSale'> | null =>
    market
      ? {
          marketId: market.marketId,
          basket: lines.map(({ itemId, variantId, quantity }) => ({ dishId: itemId, variantId, quantity })),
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

export const selectUnsentBecause = createSelector(orderingFeature.selectFailure, (failure) => failure?.unsentBecause ?? null);

export const selectPaused = createSelector(storefrontFeature.selectFeaturedMarket, (market) => market?.pause ?? null);

export const selectRefused = createSelector(orderingFeature.selectFailure, (failure) => failure?.refused ?? null);
