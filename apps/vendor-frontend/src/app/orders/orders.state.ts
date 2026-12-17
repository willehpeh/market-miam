import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { HeldAnswer, ListedOrder, ListedOrderView } from './listed-order';
import { OrderAnswer, VendorAnswers } from './vendor-answers';
import { selectMarketDays, selectMarketDaySlot } from '../market-days/store/market-day.state';
import { paymentAccountFeature } from '../payment-account/payment-account.state';

export const LoadTodaysOrders = createAction('[Orders] Load Today’s Orders', props<{ marketId: string }>());
export const LoadTodaysOrdersSuccess = createAction(
  '[Orders] Load Today’s Orders Success',
  props<{ marketId: string; orders: ListedOrderView[] }>(),
);

export const LoadTodaysOrdersFailure = createAction('[Orders] Load Today’s Orders Failure', props<{ marketId: string }>());

export const HoldAnswer = createAction('[Orders] Hold Answer', props<{ marketId: string; orderId: string; answer: HeldAnswer }>());
export const TakeBackAnswer = createAction('[Orders] Take Back Answer', props<{ orderId: string }>());
export const AnswerTaken = createAction('[Orders] Answer Taken', props<{ orderId: string; answer: HeldAnswer }>());
export const AnswerRefused = createAction('[Orders] Answer Refused', props<{ orderId: string; refused: string }>());
export const AnswerUnsent = createAction('[Orders] Answer Unsent', props<{ orderId: string }>());
export const HandOverWithoutCode = createAction('[Orders] Hand Over Without Code', props<{ marketId: string; orderId: string }>());
export const HandOverUnsent = createAction('[Orders] Hand Over Unsent', props<{ orderId: string }>());
export const DismissOrder = createAction('[Orders] Dismiss Order', props<{ orderId: string }>());

export interface OrdersState {
  listedAt: Record<string, ListedOrderView[]>;
  failedAt: Record<string, boolean>;
  answers: Record<string, OrderAnswer>;
}

export const initialState: OrdersState = {
  listedAt: {},
  failedAt: {},
  answers: {},
};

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
    on(HoldAnswer, (state, { orderId, answer }) => ({ ...state, answers: new VendorAnswers(state.answers).held(orderId, answer) })),
    on(TakeBackAnswer, (state, { orderId }) => ({ ...state, answers: new VendorAnswers(state.answers).takenBack(orderId) })),
    on(AnswerTaken, (state, { orderId, answer }) => ({ ...state, answers: new VendorAnswers(state.answers).taken(orderId, answer) })),
    on(AnswerRefused, (state, { orderId, refused }) => ({ ...state, answers: new VendorAnswers(state.answers).refused(orderId, refused) })),
    on(AnswerUnsent, (state, { orderId }) => ({ ...state, answers: new VendorAnswers(state.answers).unsent(orderId) })),
    on(DismissOrder, (state, { orderId }) => ({ ...state, answers: new VendorAnswers(state.answers).dismissed(orderId) })),
    on(HandOverWithoutCode, (state, { orderId }) => ({ ...state, answers: new VendorAnswers(state.answers).handedOver(orderId) })),
    on(HandOverUnsent, (state, { orderId }) => ({ ...state, answers: new VendorAnswers(state.answers).unsent(orderId) })),
  ),
  extraSelectors: ({ selectListedAt, selectFailedAt, selectAnswers }) => ({
    selectTodayOf: (marketId: string) =>
      createSelector(selectListedAt, selectAnswers, (listedAt, answers) => new VendorAnswers(answers).over(listedAt[marketId] ?? [])),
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
