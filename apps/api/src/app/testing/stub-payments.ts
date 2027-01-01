import { Url } from '@market-miam/common';
import { Amount, Capture, CompletedCheckout, IssuedRefund, PaidOrder, Payments, RaisedDispute } from '@market-miam/ordering';

export class StubPayments implements Payments {
  constructor(private readonly refusal: Error) {}

  startCheckout(): Promise<Url> {
    return Promise.reject(this.refusal);
  }

  completedCheckout(): Promise<CompletedCheckout> {
    return Promise.reject(this.refusal);
  }

  capture(): Promise<Capture> {
    return Promise.reject(this.refusal);
  }

  release(): Promise<void> {
    return Promise.reject(this.refusal);
  }

  refund(): Promise<void> {
    return Promise.reject(this.refusal);
  }

  orderOf(): Promise<PaidOrder> {
    return Promise.reject(this.refusal);
  }

  amountTaken(): Promise<Amount> {
    return Promise.reject(this.refusal);
  }

  issuedRefund(): Promise<IssuedRefund> {
    return Promise.reject(this.refusal);
  }

  raisedDispute(): Promise<RaisedDispute> {
    return Promise.reject(this.refusal);
  }
}
