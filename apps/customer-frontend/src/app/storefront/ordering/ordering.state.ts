import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { live } from '../live-status';
import { basketFeature } from '../basket/basket.state';
import { storefrontFeature } from '../storefront.state';
import { TermsOfSale } from '../cgv/terms-of-sale';
import { Checkout } from './ordering';

export const LoadOrdering = createAction('[Ordering] Load Ordering', props<{ subdomain: string }>());
export const LoadOrderingSuccess = createAction('[Ordering] Load Ordering Success', props<{ canTakePayments: boolean }>());
export const LoadOrderingFailure = createAction('[Ordering] Load Ordering Failure');
export const CheckOut = createAction('[Ordering] Check Out');
export const CheckoutOpened = createAction('[Ordering] Checkout Opened', props<{ url: string }>());
export const CheckoutUnsent = createAction('[Ordering] Checkout Unsent');

export interface OrderingState {
  asked: boolean;
  canTakePayments: boolean;
  unsent: boolean;
}

export const initialState: OrderingState = {
  asked: false,
  canTakePayments: false,
  unsent: false,
};

export const orderingFeature = createFeature({
  name: 'ordering',
  reducer: createReducer<OrderingState>(
    initialState,
    on(LoadOrdering, (state): OrderingState => ({ ...state, asked: true })),
    on(LoadOrderingSuccess, (state, { canTakePayments }): OrderingState => ({ ...state, canTakePayments })),
    on(CheckOut, (state): OrderingState => ({ ...state, unsent: false })),
    on(CheckoutUnsent, (state): OrderingState => ({ ...state, unsent: true })),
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
