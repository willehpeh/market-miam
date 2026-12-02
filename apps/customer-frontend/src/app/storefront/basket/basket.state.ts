import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';

export const AddToBasket = createAction('[Basket] Add To Basket', props<{ itemId: string; quantity: number }>());

export interface BasketState {
  lines: { itemId: string; quantity: number }[];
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
