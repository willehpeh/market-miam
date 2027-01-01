import { Instant } from '@market-miam/common';
import { CapturedPayment } from './captured-payment';
import { OrderForCustomer } from './order-for-customer';
import { RefundId } from './refund-id';

export interface CheckedOutOrder {
  awaitsPayment(): boolean;
  captureByHand(capturedAt: Instant): void;
  release(releasedAt: Instant): void;
  refundInFull(refundedAt: Instant): void;
  dispute(disputedAt: Instant): void;
  refund(refundId: RefundId, payment: CapturedPayment): void;
  forCustomerAt(at: Instant): OrderForCustomer;
}
