import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { StorefrontViewModel } from './storefront-view-model';

export const LoadStorefront = createAction('[Storefront] Load Storefront', props<{ subdomain: string }>());
export const LoadStorefrontSuccess = createAction(
  '[Storefront] Load Storefront Success',
  props<{ subdomain: string; view: StorefrontViewModel }>(),
);
export const LoadStorefrontFailure = createAction('[Storefront] Load Storefront Failure');

export interface StorefrontState {
  loading: boolean;
  view: StorefrontViewModel | null;
}

export const initialState: StorefrontState = {
  loading: false,
  view: null,
};

export const storefrontFeature = createFeature({
  name: 'storefront',
  reducer: createReducer<StorefrontState>(
    initialState,
    on(LoadStorefront, (state): StorefrontState => ({ ...state, loading: true })),
    on(LoadStorefrontSuccess, (state, { view }): StorefrontState => ({ ...state, loading: false, view })),
    on(LoadStorefrontFailure, (state): StorefrontState => ({ ...state, loading: false })),
  ),
});
