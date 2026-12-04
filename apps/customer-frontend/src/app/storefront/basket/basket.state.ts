import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { storefrontFeature } from '../storefront.state';
import { Basket } from './basket';
import { BasketLine, sameLine } from './basket-line';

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
      const added = { itemId, quantity, variant };
      const held = state.lines.find((line) => sameLine(line, added));
      return {
        lines: held
          ? state.lines.map((line) => (line === held ? { ...held, quantity: held.quantity + quantity } : line))
          : [...state.lines, added],
      };
    }),
    on(ChangeInBasket, (state, { itemId, quantity, variant }): BasketState => ({
      lines: state.lines
        .map((line) => (sameLine(line, { itemId, quantity, variant }) ? { ...line, quantity } : line))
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
