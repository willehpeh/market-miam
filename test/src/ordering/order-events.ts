import { Instant } from '@market-miam/common';
import { CaptureRefused, OrderLeftUnpaid, DayClosedByHand, DayReopened, HoldReleased, OrderAccepted, OrderCancelled, OrderCollected, OrderCollectedWithoutCode, OrderExpired, OrderForfeitedByVendor, OrderPlaced, OrderNotCollected, OrderNotPlaced, OrderRefusedByClosing, OrderRefusedForSoldOutDish, OrderWithdrawn, PaymentCapturedByHand, PaymentRefunded, PaymentTaken, UnmatchedCodeEntered, WrongCodeAlarmTripped, RefundFailed, PaymentDisputed, DisputeWon, DisputeLost, OrderRefundedInFull, OrderReleased, OrderCapturedByHand, OrderDisputed } from '@market-miam/ordering';
import { TestCompletedCheckout, TestPlaceOrder } from './place-order/test-data';

const checkout = TestCompletedCheckout.valid();
const { accountId, placedAt } = TestPlaceOrder.valid();
const { acceptedTermsOfSale, customerEmail, ...order } = checkout.order;

export const orderBookStream = (): string =>
  ['ordering-order-book', checkout.vendorId, checkout.order.marketId, checkout.order.date].join('/');

export const orderPlaced = (overrides: Partial<OrderPlaced['payload']> = {}): OrderPlaced => ({
  type: 'OrderPlaced',
  payload: { ...order, accountId, acceptedTermsOfSale, customerEmail, number: 1, placedAt,
    answerBy: new Instant(placedAt).plusMinutes(15).value(), ...overrides },
  version: 1,
});

export const orderNotPlaced = (overrides: Partial<OrderNotPlaced['payload']> = {}): OrderNotPlaced => ({
  type: 'OrderNotPlaced',
  payload: { ...order, accountId, reason: 'sold-out', customerEmail, notPlacedAt: placedAt, ...overrides },
  version: 1,
});

export const orderAccepted = (overrides: Partial<OrderAccepted['payload']> = {}): OrderAccepted => ({
  type: 'OrderAccepted',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    acceptedAt: new Instant(placedAt).plusMinutes(3).value(),
    ...overrides,
  },
  version: 1,
});

export const paymentTaken = (overrides: Partial<PaymentTaken['payload']> = {}): PaymentTaken => ({
  type: 'PaymentTaken',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    code: '123456',
    amount: 1850,
    takenAt: new Instant(placedAt).plusMinutes(4).value(),
    ...overrides,
  },
  version: 1,
});

export const orderCancelled = (overrides: Partial<OrderCancelled['payload']> = {}): OrderCancelled => ({
  type: 'OrderCancelled',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    cancelledAt: new Instant(placedAt).plusMinutes(2).value(),
    ...overrides,
  },
  version: 1,
});

export const orderExpired = (overrides: Partial<OrderExpired['payload']> = {}): OrderExpired => ({
  type: 'OrderExpired',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    expiredAt: new Instant(placedAt).plusMinutes(11).value(),
    ...overrides,
  },
  version: 1,
});

export const holdReleased = (overrides: Partial<HoldReleased['payload']> = {}): HoldReleased => ({
  type: 'HoldReleased',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    releasedAt: new Instant(placedAt).plusMinutes(5).value(),
    ...overrides,
  },
  version: 1,
});

export const paymentCapturedByHand = (overrides: Partial<PaymentCapturedByHand['payload']> = {}): PaymentCapturedByHand => ({
  type: 'PaymentCapturedByHand',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    amount: 1850,
    capturedAt: new Instant(placedAt).plusMinutes(4).value(),
    ...overrides,
  },
  version: 1,
});

export const orderWithdrawn = (overrides: Partial<OrderWithdrawn['payload']> = {}): OrderWithdrawn => ({
  type: 'OrderWithdrawn',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    withdrawnAt: new Instant(placedAt).plusMinutes(2).value(),
    ...overrides,
  },
  version: 1,
});

export const orderCollected = (overrides: Partial<OrderCollected['payload']> = {}): OrderCollected => ({
  type: 'OrderCollected',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    collectedAt: new Instant(placedAt).plusMinutes(8).value(),
    ...overrides,
  },
  version: 1,
});

export const wrongCodeAlarmTripped = (overrides: Partial<WrongCodeAlarmTripped['payload']> = {}): WrongCodeAlarmTripped => ({
  type: 'WrongCodeAlarmTripped',
  payload: {
    marketId: order.marketId,
    date: order.date,
    trippedAt: new Instant(placedAt).plusMinutes(8).value(),
    ...overrides,
  },
  version: 1,
});

export const unmatchedCodeEntered = (overrides: Partial<UnmatchedCodeEntered['payload']> = {}): UnmatchedCodeEntered => ({
  type: 'UnmatchedCodeEntered',
  payload: {
    marketId: order.marketId,
    date: order.date,
    enteredAt: new Instant(placedAt).plusMinutes(8).value(),
    ...overrides,
  },
  version: 1,
});

export const orderCollectedWithoutCode = (overrides: Partial<OrderCollectedWithoutCode['payload']> = {}): OrderCollectedWithoutCode => ({
  type: 'OrderCollectedWithoutCode',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    collectedAt: new Instant(placedAt).plusMinutes(8).value(),
    ...overrides,
  },
  version: 1,
});

export const dayClosedByHand = (overrides: Partial<DayClosedByHand['payload']> = {}): DayClosedByHand => ({
  type: 'DayClosedByHand',
  payload: {
    marketId: order.marketId,
    date: order.date,
    closedAt: new Instant(placedAt).plusMinutes(3).value(),
    ...overrides,
  },
  version: 1,
});

export const orderRefusedByClosing = (overrides: Partial<OrderRefusedByClosing['payload']> = {}): OrderRefusedByClosing => ({
  type: 'OrderRefusedByClosing',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    refusedAt: new Instant(placedAt).plusMinutes(3).value(),
    ...overrides,
  },
  version: 1,
});

export const dayReopened = (overrides: Partial<DayReopened['payload']> = {}): DayReopened => ({
  type: 'DayReopened',
  payload: {
    marketId: order.marketId,
    date: order.date,
    reopenedAt: new Instant(placedAt).plusMinutes(5).value(),
    ...overrides,
  },
  version: 1,
});

export const orderNotCollected = (overrides: Partial<OrderNotCollected['payload']> = {}): OrderNotCollected => ({
  type: 'OrderNotCollected',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    notCollectedAt: new Instant(placedAt).plusMinutes(80).value(),
    ...overrides,
  },
  version: 1,
});

export const orderForfeitedByVendor = (overrides: Partial<OrderForfeitedByVendor['payload']> = {}): OrderForfeitedByVendor => ({
  type: 'OrderForfeitedByVendor',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    forfeitedAt: new Instant(placedAt).plusMinutes(80).value(),
    ...overrides,
  },
  version: 1,
});

export const paymentRefunded = (overrides: Partial<PaymentRefunded['payload']> = {}): PaymentRefunded => ({
  type: 'PaymentRefunded',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    refundId: 're_test_1',
    amount: 1850,
    refundedAt: new Instant(placedAt).plusMinutes(45).value(),
    ...overrides,
  },
  version: 1,
});

export const refundFailed = (overrides: Partial<RefundFailed['payload']> = {}): RefundFailed => ({
  type: 'RefundFailed',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    refundId: 're_test_1',
    amount: 1850,
    failedAt: new Instant(placedAt).plusMinutes(60).value(),
    ...overrides,
  },
  version: 1,
});

export const paymentDisputed = (overrides: Partial<PaymentDisputed['payload']> = {}): PaymentDisputed => ({
  type: 'PaymentDisputed',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    disputeId: 'dp_test_1',
    amount: 1850,
    disputedAt: new Instant(placedAt).plusMinutes(4320).value(),
    ...overrides,
  },
  version: 1,
});

export const disputeWon = (overrides: Partial<DisputeWon['payload']> = {}): DisputeWon => ({
  type: 'DisputeWon',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    disputeId: 'dp_test_1',
    wonAt: new Instant(placedAt).plusMinutes(40000).value(),
    ...overrides,
  },
  version: 1,
});

export const disputeLost = (overrides: Partial<DisputeLost['payload']> = {}): DisputeLost => ({
  type: 'DisputeLost',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    disputeId: 'dp_test_1',
    lostAt: new Instant(placedAt).plusMinutes(40000).value(),
    ...overrides,
  },
  version: 1,
});

export const orderRefundedInFull = (overrides: Partial<OrderRefundedInFull['payload']> = {}): OrderRefundedInFull => ({
  type: 'OrderRefundedInFull',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    refundedAt: new Instant(placedAt).plusMinutes(45).value(),
    ...overrides,
  },
  version: 1,
});

export const orderReleased = (overrides: Partial<OrderReleased['payload']> = {}): OrderReleased => ({
  type: 'OrderReleased',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    releasedAt: new Instant(placedAt).plusMinutes(5).value(),
    ...overrides,
  },
  version: 1,
});

export const orderCapturedByHand = (overrides: Partial<OrderCapturedByHand['payload']> = {}): OrderCapturedByHand => ({
  type: 'OrderCapturedByHand',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    capturedAt: new Instant(placedAt).plusMinutes(4).value(),
    ...overrides,
  },
  version: 1,
});

export const orderDisputed = (overrides: Partial<OrderDisputed['payload']> = {}): OrderDisputed => ({
  type: 'OrderDisputed',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    disputedAt: new Instant(placedAt).plusMinutes(4320).value(),
    ...overrides,
  },
  version: 1,
});

export const orderRefusedForSoldOutDish = (overrides: Partial<OrderRefusedForSoldOutDish['payload']> = {}): OrderRefusedForSoldOutDish => ({
  type: 'OrderRefusedForSoldOutDish',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    soldOut: { dishId: 'dish-id', name: 'Dish' },
    refusedAt: new Instant(placedAt).plusMinutes(3).value(),
    ...overrides,
  },
  version: 1,
});

export const captureRefused = (overrides: Partial<CaptureRefused['payload']> = {}): CaptureRefused => ({
  type: 'CaptureRefused',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    refusedAt: new Instant(placedAt).plusMinutes(4).value(),
    ...overrides,
  },
  version: 1,
});

export const orderLeftUnpaid = (overrides: Partial<OrderLeftUnpaid['payload']> = {}): OrderLeftUnpaid => ({
  type: 'OrderLeftUnpaid',
  payload: {
    orderId: order.orderId,
    marketId: order.marketId,
    date: order.date,
    paymentId: order.paymentId,
    accountId,
    leftUnpaidAt: new Instant(placedAt).plusMinutes(4).value(),
    ...overrides,
  },
  version: 1,
});
