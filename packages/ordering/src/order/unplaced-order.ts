import { CheckedOutOrder } from './checked-out-order';
import { OrderForCustomer } from './order-for-customer';
import { RefusalReason } from './refusal-reason';

export class UnplacedOrder implements CheckedOutOrder {
  constructor(private readonly _reason: RefusalReason) {}

  awaitsPayment(): boolean {
    return false;
  }

  captureByHand(): void {
    return;
  }

  release(): void {
    return;
  }

  refundInFull(): void {
    return;
  }

  dispute(): void {
    return;
  }

  refund(): void {
    return;
  }

  forCustomerAt(): OrderForCustomer {
    return { state: 'not-placed', reason: this._reason };
  }
}
