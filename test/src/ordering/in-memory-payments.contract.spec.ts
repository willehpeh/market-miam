import { Url } from '@market-miam/common';
import { CheckoutId, InMemoryPayments, PaymentAccountId } from '@market-miam/ordering';
import { Customer, paymentsContract } from './payments.contract';

class InMemoryCustomer implements Customer {
  constructor(
    private readonly payments: InMemoryPayments,
    private readonly email: string,
  ) {}

  async pays(address: Url): Promise<CheckoutId> {
    return this.payments.payAt(address, this.email);
  }

  async paysThenDisputes(address: Url): Promise<CheckoutId> {
    return this.payments.payDisputingAt(address, this.email);
  }

  async landsAfterPaying(address: Url): Promise<string | undefined> {
    return this.payments.checkoutAt(address.value())?.successAddress;
  }

  async goesBackFrom(address: Url): Promise<string | undefined> {
    return this.payments.checkoutAt(address.value())?.cancelAddress;
  }
}

paymentsContract('InMemoryPayments', () => {
  const payments = new InMemoryPayments();
  return {
    payments,
    accountId: new PaymentAccountId('acct_1'),
    customer: (email) => new InMemoryCustomer(payments, email),
    refundOf: async (paymentId) => payments.refundOf(paymentId),
    disputeOf: async (paymentId) => payments.disputeOf(paymentId),
  };
});
