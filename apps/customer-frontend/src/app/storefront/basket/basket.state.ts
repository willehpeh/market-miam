import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { storefrontFeature } from '../storefront.state';
import { Basket } from './basket';
import { BasketLine } from './basket-line';

export const AddToBasket = createAction('[Basket] Add To Basket', props<BasketLine>());
export const EmptyBasket = createAction('[Basket] Empty Basket');

export interface BasketState {
  lines: BasketLine[];
}

const initialState: BasketState = { lines: [] };

export const basketFeature = createFeature({
  name: 'basket',
  reducer: createReducer(
    initialState,
    on(AddToBasket, (state, { itemId, quantity }): BasketState => ({ lines: [...state.lines, { itemId, quantity }] })),
    on(EmptyBasket, (): BasketState => initialState),
  ),
  extraSelectors: ({ selectLines }) => {
    const selectBasket = createSelector(selectLines, (lines) => new Basket(lines));
    return {
      selectBasket,
      selectDishCount: createSelector(selectBasket, (basket) => basket.dishCount()),
    };
  },
});

const selectFeaturedMenu = createSelector(storefrontFeature.selectFeaturedMarket, (market) => market?.items ?? []);

export const selectBasketTotal = createSelector(basketFeature.selectBasket, selectFeaturedMenu, (basket, menu) => basket.total(menu));

export const selectBasketLines = createSelector(basketFeature.selectBasket, selectFeaturedMenu, (basket, menu) => basket.lines(menu));
