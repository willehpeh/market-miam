import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { CheckOut } from '../ordering/ordering.actions';
import { LoadStorefrontSuccess, storefrontFeature } from '../storefront.state';
import { featuredMarket } from '../storefront-view-model';
import { Basket } from './basket';
import { BasketLine, sameLine } from './basket-line';

export const AddToBasket = createAction('[Basket] Add To Basket', props<BasketLine>());
export const ChangeInBasket = createAction('[Basket] Change In Basket', props<BasketLine>());
export const EmptyBasket = createAction('[Basket] Empty Basket');
export const NameCustomer = createAction('[Basket] Name Customer', props<{ name: string }>());
export const BasketOrdered = createAction('[Basket] Basket Ordered');

export interface BasketState {
  lines: BasketLine[];
  withdrawn: boolean;
  emptied: boolean;
  customerName: string;
}

export const initialState: BasketState = { lines: [], withdrawn: false, emptied: false, customerName: '' };

const selectFeaturedMenu = createSelector(storefrontFeature.selectFeaturedMarket, (market) => market?.items ?? []);

export const basketFeature = createFeature({
  name: 'basket',
  reducer: createReducer(
    initialState,
    on(AddToBasket, (state, { itemId, quantity, variantId }): BasketState => {
      const added = { itemId, quantity, variantId };
      const inBasket = state.lines.find((line) => sameLine(line, added));
      return {
        ...state,
        withdrawn: false,
        lines: inBasket
          ? state.lines.map((line) => (line === inBasket ? { ...inBasket, quantity: inBasket.quantity + quantity } : line))
          : [...state.lines, added],
      };
    }),
    on(ChangeInBasket, (state, changed): BasketState => ({
      ...state,
      withdrawn: false,
      lines: state.lines
        .map((line) => (sameLine(line, changed) ? { ...line, quantity: changed.quantity } : line))
        .filter((line) => line.quantity > 0),
    })),
    on(EmptyBasket, (state): BasketState => ({ ...initialState, emptied: state.lines.length > 0 })),
    on(NameCustomer, (state, { name }): BasketState => ({ ...state, customerName: name })),
    on(BasketOrdered, (): BasketState => initialState),
    on(CheckOut, (state): BasketState => ({ ...state, withdrawn: false })),
    on(LoadStorefrontSuccess, (state, { view }): BasketState => {
      const basket = new Basket(state.lines, featuredMarket(view)?.items ?? []);
      return basket.offersEveryLine() ? state : { ...state, lines: basket.offered(), withdrawn: true };
    }),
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
