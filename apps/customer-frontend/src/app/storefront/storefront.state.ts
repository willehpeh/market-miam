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
}

export const initialState: StorefrontState = {
  view: null,
};

export const storefrontFeature = createFeature({
  name: 'storefront',
  reducer: createReducer<StorefrontState>(
    initialState,
    on(LoadStorefrontSuccess, (state, { view }): StorefrontState => ({ ...state, view })),
  ),
  extraSelectors: ({ selectView }) => ({
    selectFeaturedMarket: createSelector(selectView, featuredMarket),
    selectPublished: createSelector(selectView, publishedStorefront),
  }),
});
