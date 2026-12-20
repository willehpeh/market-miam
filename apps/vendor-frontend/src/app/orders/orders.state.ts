import { createAction, createFeature, createReducer, createSelector, on, props } from '@ngrx/store';
import { HeldAnswer, ListedOrder, ListedOrderView } from './listed-order';
import { OrderAct, VendorActs } from './vendor-acts';
import { CodeAnswer, CodeEntry } from './code-entry';
import { NO_PAUSE, OnlineOrdersPauseView } from './online-orders-pause';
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
export const EnterCode = createAction('[Orders] Enter Code', props<{ marketId: string; code: string }>());
export const CodeAnswered = createAction('[Orders] Code Answered', props<{ marketId: string; code: string; answer: CodeAnswer }>());
export const DismissOrder = createAction('[Orders] Dismiss Order', props<{ orderId: string }>());
export const LoadOnlineOrdersPause = createAction('[Orders] Load Online Orders Pause', props<{ marketId: string }>());
export const LoadOnlineOrdersPauseSuccess = createAction(
  '[Orders] Load Online Orders Pause Success',
  props<{ marketId: string; pause: OnlineOrdersPauseView }>(),
);
export const LoadOnlineOrdersPauseFailure = createAction('[Orders] Load Online Orders Pause Failure', props<{ marketId: string }>());
export const PauseOnlineOrders = createAction('[Orders] Pause Online Orders', props<{ marketId: string; minutes?: number }>());
export const ResumeOnlineOrders = createAction('[Orders] Resume Online Orders', props<{ marketId: string }>());

export interface OrdersState {
  listedAt: Record<string, ListedOrderView[]>;
  failedAt: Record<string, boolean>;
  acts: Record<string, OrderAct>;
  codeEntries: Record<string, CodeEntry>;
  pausedAt: Record<string, OnlineOrdersPauseView>;
}

export const initialState: OrdersState = {
  listedAt: {},
  failedAt: {},
  acts: {},
  codeEntries: {},
  pausedAt: {},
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
    on(HoldAnswer, (state, { orderId, answer }) => ({ ...state, acts: new VendorActs(state.acts).held(orderId, answer) })),
    on(TakeBackAnswer, (state, { orderId }) => ({ ...state, acts: new VendorActs(state.acts).takenBack(orderId) })),
    on(AnswerTaken, (state, { orderId, answer }) => ({ ...state, acts: new VendorActs(state.acts).taken(orderId, answer) })),
    on(AnswerRefused, (state, { orderId, refused }) => ({ ...state, acts: new VendorActs(state.acts).refused(orderId, refused) })),
    on(AnswerUnsent, (state, { orderId }) => ({ ...state, acts: new VendorActs(state.acts).unsent(orderId) })),
    on(DismissOrder, (state, { orderId }) => ({ ...state, acts: new VendorActs(state.acts).dismissed(orderId) })),
    on(HandOverWithoutCode, (state, { orderId }) => ({ ...state, acts: new VendorActs(state.acts).handedOver(orderId) })),
    on(CodeAnswered, (state, { marketId, code, answer }) => ({ ...state, codeEntries: { ...state.codeEntries, [marketId]: { code, ...answer } } })),
    on(LoadOnlineOrdersPauseSuccess, (state, { marketId, pause }) => ({ ...state, pausedAt: { ...state.pausedAt, [marketId]: pause } })),
    on(LoadOnlineOrdersPauseFailure, (state, { marketId }) => ({ ...state, pausedAt: { ...state.pausedAt, [marketId]: NO_PAUSE } })),
    on(HandOverUnsent, (state, { orderId }) => ({ ...state, acts: new VendorActs(state.acts).unsent(orderId) })),
  ),
  extraSelectors: ({ selectListedAt, selectFailedAt, selectActs, selectCodeEntries, selectPausedAt }) => ({
    selectOnlineOrdersPauseOf: (marketId: string) => createSelector(selectPausedAt, (pausedAt) => pausedAt[marketId] ?? NO_PAUSE),
    selectTodayOf: (marketId: string) =>
      createSelector(selectListedAt, selectActs, (listedAt, acts) => new VendorActs(acts).over(listedAt[marketId] ?? [])),
    selectNewOrderCountOf: (marketId: string) =>
      createSelector(
        selectListedAt,
        (listedAt) => (listedAt[marketId] ?? []).filter((order) => new ListedOrder(order).awaitsAnswer()).length,
      ),
    selectCodeEntryOf: (marketId: string) => createSelector(selectCodeEntries, (codeEntries): CodeEntry | undefined => codeEntries[marketId]),
    selectFailureOf: (marketId: string) => createSelector(selectFailedAt, (failedAt) => failedAt[marketId] ?? false),
  }),
});

export const selectMarketsOpenForOrders = createSelector(
  selectMarketDays,
  selectMarketDaySlot,
  paymentAccountFeature.selectCanTakePayments,
  ordersFeature.selectListedAt,
  (days, slot, canTakePayments, listedAt) => {
    const shown = slot.status === 'found' ? [...days, slot.day] : days;
    const open = shown.filter((day) => day.isToday() && day.isOpenForOrders()).map((day) => day.marketId());
    return [...new Set(open)].filter((marketId) => canTakePayments || (listedAt[marketId] ?? []).length > 0);
  },
);
