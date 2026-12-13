import { Instant } from '@market-miam/common';
import { UnansweredOrder } from './unanswered-order';

export abstract class UnansweredOrders {
  abstract pastAnswerBy(now: Instant): Promise<UnansweredOrder[]>;
}
