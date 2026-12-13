import { Instant } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { UnansweredOrder } from './unanswered-order';

export abstract class UnansweredOrders {
  abstract pastAnswerBy(now: Instant): Promise<UnansweredOrder[]>;
  abstract awaitingAnswerFrom(vendorId: VendorId): Promise<UnansweredOrder[]>;
}
