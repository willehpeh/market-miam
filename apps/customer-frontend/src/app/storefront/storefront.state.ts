import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { featuredMarket, publishedStorefront, StorefrontViewModel } from './storefront-view-model';

export const LoadStorefront = createAction('[Storefront] Load Storefront', props<{ subdomain: string }>());
export const LoadStorefrontSuccess = createAction(
  '[Storefront] Load Storefront Success',
  props<{ subdomain: string; view: StorefrontViewModel }>(),
);
export const LoadStorefrontFailure = createAction('[Storefront] Load Storefront Failure');

export interface StorefrontState {
  view: StorefrontViewModel | null;
  awaited: boolean;
}

export const initialState: StorefrontState = {
  view: null,
  awaited: false,
};

export const storefrontFeature = createFeature({
  name: 'storefront',
  reducer: createReducer<StorefrontState>(
    initialState,
    on(LoadStorefront, (state): StorefrontState => ({ ...state, awaited: true })),
    on(LoadStorefrontSuccess, (state, { view }): StorefrontState => ({ ...state, view, awaited: false })),
    on(LoadStorefrontFailure, (state): StorefrontState => ({ ...state, awaited: false })),
  ),
  extraSelectors: ({ selectView }) => ({
    selectFeaturedMarket: createSelector(selectView, featuredMarket),
    selectPublished: createSelector(selectView, publishedStorefront),
  }),
});
