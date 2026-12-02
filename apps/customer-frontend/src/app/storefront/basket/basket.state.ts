import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { Euros } from '../../core/euros';
import { storefrontFeature } from '../storefront.state';
import { BasketLine } from './basket-line';

export const AddToBasket = createAction('[Basket] Add To Basket', props<BasketLine>());

export interface BasketState {
  lines: BasketLine[];
}

const initialState: BasketState = { lines: [] };

export const basketFeature = createFeature({
  name: 'basket',
  reducer: createReducer(
    initialState,
    on(AddToBasket, (state, { itemId, quantity }): BasketState => ({ lines: [...state.lines, { itemId, quantity }] })),
  ),
  extraSelectors: ({ selectLines }) => ({
    selectDishCount: createSelector(selectLines, (lines) => lines.reduce((count, line) => count + line.quantity, 0)),
  }),
});

export const selectBasketTotal = createSelector(basketFeature.selectLines, storefrontFeature.selectFeaturedMarket, (lines, market) =>
  Euros.ofCents(
    lines.reduce((cents, line) => cents + (market?.items.find((dish) => dish.itemId === line.itemId)?.price ?? 0) * line.quantity, 0),
  ),
);
