import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { HeldAnswer, ListedOrder, ListedOrderView, STATE_ONCE_TAKEN, stateAsRefused } from './listed-order';
import { VendorAnswers } from './vendor-answers';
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
export const AnswerTaken = createAction('[Orders] Answer Taken', props<{ marketId: string; orderId: string }>());
export const AnswerUnsent = createAction('[Orders] Answer Unsent', props<{ marketId: string; orderId: string }>());
export const DismissOrder = createAction('[Orders] Dismiss Order', props<{ orderId: string }>());
export const AnswerRefused = createAction('[Orders] Answer Refused', props<{ marketId: string; orderId: string; refused: string }>());

export interface OrdersState {
  listedAt: Record<string, ListedOrderView[]>;
  failedAt: Record<string, boolean>;
  heldAnswers: Record<string, HeldAnswer>;
  takenStates: Record<string, string>;
  dismissed: string[];
  unsent: string[];
}

export const initialState: OrdersState = {
  listedAt: {},
  failedAt: {},
  heldAnswers: {},
  takenStates: {},
  dismissed: [],
  unsent: [],
};

function holding(state: OrdersState, orderId: string, answer: HeldAnswer): OrdersState {
  return {
    ...state,
    heldAnswers: { ...state.heldAnswers, [orderId]: answer },
    unsent: state.unsent.filter((unsentId) => unsentId !== orderId),
  };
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
    on(AcceptOrder, (state, { orderId }) => holding(state, orderId, 'accept')),
    on(RefuseOrder, (state, { orderId }) => holding(state, orderId, 'refuse')),
    on(TakeBackAnswer, (state, { orderId }) => {
      const { [orderId]: _takenBack, ...heldAnswers } = state.heldAnswers;
      return { ...state, heldAnswers };
    }),
    on(AnswerTaken, (state, { orderId }) => {
      const { [orderId]: taken, ...heldAnswers } = state.heldAnswers;
      return { ...state, heldAnswers, takenStates: { ...state.takenStates, [orderId]: STATE_ONCE_TAKEN[taken] } };
    }),
    on(AnswerUnsent, (state, { orderId }) => {
      const { [orderId]: _unsent, ...heldAnswers } = state.heldAnswers;
      return { ...state, heldAnswers, unsent: [...state.unsent, orderId] };
    }),
    on(DismissOrder, (state, { orderId }) => ({ ...state, dismissed: [...state.dismissed, orderId] })),
    on(AnswerRefused, (state, { orderId, refused }) => {
      const { [orderId]: _refused, ...heldAnswers } = state.heldAnswers;
      return { ...state, heldAnswers, takenStates: { ...state.takenStates, [orderId]: stateAsRefused(refused) } };
    }),
  ),
  extraSelectors: ({ selectListedAt, selectFailedAt, selectHeldAnswers, selectTakenStates, selectDismissed, selectUnsent }) => ({
    selectTodayOf: (marketId: string) =>
      createSelector(
        selectListedAt,
        selectHeldAnswers,
        selectTakenStates,
        selectDismissed,
        selectUnsent,
        (listedAt, heldAnswers, takenStates, dismissed, unsent) =>
          new VendorAnswers(heldAnswers, takenStates, dismissed, unsent).over(listedAt[marketId] ?? []),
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
