import { createSelector } from '@ngrx/store';
import { selectMarketDays, selectMarketDaySlot } from '../market-days/store/market-day.state';
import { ordersFeature } from '../orders/orders.state';
import { paymentAccountFeature } from '../payment-account/payment-account.state';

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
