import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { storefrontFeature } from '../storefront.state';
import { Basket } from './basket';
import { BasketLine } from './basket-line';

export const AddToBasket = createAction('[Basket] Add To Basket', props<BasketLine>());
export const ChangeInBasket = createAction('[Basket] Change In Basket', props<BasketLine>());
export const EmptyBasket = createAction('[Basket] Empty Basket');

export interface BasketState {
  lines: BasketLine[];
}

const initialState: BasketState = { lines: [] };

const selectFeaturedMenu = createSelector(storefrontFeature.selectFeaturedMarket, (market) => market?.items ?? []);

export const basketFeature = createFeature({
  name: 'basket',
  reducer: createReducer(
    initialState,
    on(AddToBasket, (state, { itemId, quantity, variant }): BasketState => {
      const held = state.lines.find((line) => line.itemId === itemId && line.variant === variant);
      return {
        lines: held
          ? state.lines.map((line) => (line === held ? { itemId, quantity: held.quantity + quantity, variant } : line))
          : [...state.lines, { itemId, quantity, variant }],
      };
    }),
    on(ChangeInBasket, (state, { itemId, quantity }): BasketState => ({
      lines: state.lines
        .map((line) => (line.itemId === itemId ? { itemId, quantity } : line))
        .filter((line) => line.quantity > 0),
    })),
    on(EmptyBasket, (): BasketState => initialState),
  ),
  extraSelectors: ({ selectLines }) => {
    const selectBasket = createSelector(selectLines, selectFeaturedMenu, (lines, menu) => new Basket(lines, menu));
    return {
      selectBasket,
      selectDishCount: createSelector(selectBasket, (basket) => basket.dishCount()),
    };
  },
});

export const selectBasketTotal = createSelector(basketFeature.selectBasket, (basket) => basket.total());

export const selectBasketLines = createSelector(basketFeature.selectBasket, (basket) => basket.lines());
