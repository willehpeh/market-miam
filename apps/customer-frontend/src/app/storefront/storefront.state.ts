import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { CustomerStorefront } from './customer-storefront';
import { toViewModel } from './storefront-view-model';

export const LoadStorefront = createAction('[Storefront] Load Storefront', props<{ subdomain: string }>());
export const LoadStorefrontSuccess = createAction(
  '[Storefront] Load Storefront Success',
  props<{ subdomain: string; storefront: CustomerStorefront }>(),
);
export const LoadStorefrontFailure = createAction('[Storefront] Load Storefront Failure');

export interface StorefrontState {
  loading: boolean;
  storefront: CustomerStorefront | undefined;
}

export const initialState: StorefrontState = {
  loading: false,
  storefront: undefined,
};

export const storefrontFeature = createFeature({
  name: 'storefront',
  reducer: createReducer<StorefrontState>(
    initialState,
    on(LoadStorefront, (state): StorefrontState => ({ ...state, loading: true })),
    on(LoadStorefrontSuccess, (state, { storefront }): StorefrontState => ({ ...state, loading: false, storefront })),
    on(LoadStorefrontFailure, (state): StorefrontState => ({ ...state, loading: false })),
  ),
});

export const selectView = createSelector(storefrontFeature.selectStorefront, (storefront) =>
  storefront ? toViewModel(storefront) : null,
);
