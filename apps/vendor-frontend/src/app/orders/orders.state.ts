import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { HeldAnswer, ListedOrder, ListedOrderView } from './listed-order';
import { selectMarketDays, selectMarketDaySlot } from '../market-days/store/market-day.state';
import { paymentAccountFeature } from '../payment-account/payment-account.state';

export const LoadTodaysOrders = createAction('[Orders] Load Today’s Orders', props<{ marketId: string }>());
export const LoadTodaysOrdersSuccess = createAction(
  '[Orders] Load Today’s Orders Success',
  props<{ marketId: string; orders: ListedOrderView[] }>(),
);

export const LoadTodaysOrdersFailure = createAction('[Orders] Load Today’s Orders Failure', props<{ marketId: string }>());

export const AcceptOrder = createAction('[Orders] Accept Order', props<{ marketId: string; orderId: string }>());
export const RefuseOrder = createAction('[Orders] Refuse Order', props<{ marketId: string; orderId: string }>());
export const TakeBackAnswer = createAction('[Orders] Take Back Answer', props<{ marketId: string; orderId: string }>());

export interface OrdersState {
  listedAt: Record<string, ListedOrderView[]>;
  failedAt: Record<string, boolean>;
  heldAnswersAt: Record<string, Record<string, HeldAnswer>>;
}

export const initialState: OrdersState = {
  listedAt: {},
  failedAt: {},
  heldAnswersAt: {},
};

function holding(state: OrdersState, marketId: string, orderId: string, answer: HeldAnswer): OrdersState {
  return { ...state, heldAnswersAt: { ...state.heldAnswersAt, [marketId]: { ...state.heldAnswersAt[marketId], [orderId]: answer } } };
}

export const ordersFeature = createFeature({
  name: 'orders',
  reducer: createReducer(
    initialState,
    on(LoadTodaysOrdersSuccess, (state, { marketId, orders }) => ({
      ...state,
      listedAt: { ...state.listedAt, [marketId]: orders },
      failedAt: { ...state.failedAt, [marketId]: false },
    })),
    on(LoadTodaysOrdersFailure, (state, { marketId }) => ({ ...state, failedAt: { ...state.failedAt, [marketId]: true } })),
    on(AcceptOrder, (state, { marketId, orderId }) => holding(state, marketId, orderId, 'accept')),
    on(RefuseOrder, (state, { marketId, orderId }) => holding(state, marketId, orderId, 'refuse')),
    on(TakeBackAnswer, (state, { marketId, orderId }) => {
      const { [orderId]: _takenBack, ...held } = state.heldAnswersAt[marketId] ?? {};
      return { ...state, heldAnswersAt: { ...state.heldAnswersAt, [marketId]: held } };
    }),
  ),
  extraSelectors: ({ selectListedAt, selectFailedAt, selectHeldAnswersAt }) => ({
    selectTodayOf: (marketId: string) =>
      createSelector(selectListedAt, selectHeldAnswersAt, (listedAt, heldAnswersAt) =>
        (listedAt[marketId] ?? []).map((order) => {
          const held = heldAnswersAt[marketId]?.[order.orderId];
          return held ? { ...order, held } : order;
        }),
      ),
    selectNewOrderCountOf: (marketId: string) =>
      createSelector(
        selectListedAt,
        (listedAt) => (listedAt[marketId] ?? []).filter((order) => new ListedOrder(order).awaitsAnswer()).length,
      ),
    selectFailureOf: (marketId: string) => createSelector(selectFailedAt, (failedAt) => failedAt[marketId] ?? false),
  }),
});

export const selectMarketsOpenForOrders = createSelector(
  selectMarketDays,
  selectMarketDaySlot,
  paymentAccountFeature.selectCanTakePayments,
  (days, slot, canTakePayments) => {
    const shown = slot.status === 'found' ? [...days, slot.day] : days;
    const open = shown.filter((day) => day.isToday() && day.isOpenForOrders()).map((day) => day.marketId());
    return canTakePayments ? [...new Set(open)] : [];
  },
);
