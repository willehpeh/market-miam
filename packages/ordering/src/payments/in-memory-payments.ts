import { Email, Url } from '@market-miam/common';
import { AcceptedTermsOfSale, CustomerName, OrderId, OrderLine, VendorMarketDay } from '../order';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { CheckoutId } from './checkout-id';
import { PaymentId } from './payment-id';
import { Checkout, CompletedCheckout, Payments } from './payments';

type StartedCheckout = {
  accountId: string;
  orderId: string;
  vendorId: string;
  marketId: string;
  date: string;
  lines: OrderLine[];
  expiresAt: string;
  acceptedTermsOfSale: string;
  customerName?: string;
};

export type CompletedPage = {
  vendorId: string;
  order: {
    orderId: string;
    marketId: string;
    date: string;
    lines: OrderLine[];
    paymentId: string;
    acceptedTermsOfSale: string;
    customerName?: string;
    customerEmail: string;
  };
};

export class InMemoryPayments implements Payments {
  private readonly completedPages = new Map<string, CompletedPage>();
  private readonly startedCheckouts = new Map<string, StartedCheckout>();

  complete(checkoutId: string, page: CompletedPage): void {
    this.completedPages.set(checkoutId, page);
  }

  payAt(address: Url, customerEmail: string): CheckoutId {
    const started = this.startedCheckouts.get(address.value());
    if (!started) {
      throw new Error(`No checkout at ${address.value()}`);
    }
    const checkoutId = `cs_${this.completedPages.size + 1}`;
    const { orderId, vendorId, marketId, date, lines, acceptedTermsOfSale, customerName } = started;
    this.complete(checkoutId, {
      vendorId,
      order: {
        orderId,
        marketId,
        date,
        lines,
        paymentId: `pi_${this.completedPages.size + 1}`,
        acceptedTermsOfSale,
        ...withName(customerName),
        customerEmail,
      },
    });
    return new CheckoutId(checkoutId);
  }

  async startCheckout(accountId: PaymentAccountId, { orderId, marketDay, expiresAt, acceptedTermsOfSale, customerName, ...checkout }: Checkout): Promise<Url> {
    const address = `https://checkout.stripe.test/${this.startedCheckouts.size + 1}`;
    this.startedCheckouts.set(address, { accountId: accountId.value(), ...marketDay.value(), ...checkout, orderId: orderId.value(), expiresAt: expiresAt.value(), acceptedTermsOfSale: acceptedTermsOfSale.value(), ...withName(customerName.value()) });
    return new Url(address);
  }

  checkoutAt(address: string): StartedCheckout | undefined {
    return this.startedCheckouts.get(address);
  }

  async completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout> {
    const page = this.completedPages.get(checkoutId.value());
    if (!page) {
      throw new Error(`No completed checkout ${checkoutId.value()}`);
    }
    const { orderId, marketId, date, paymentId, acceptedTermsOfSale, customerName, customerEmail, ...order } = page.order;
    return {
      marketDay: VendorMarketDay.from({ vendorId: page.vendorId, marketId, date }),
      order: { ...order, orderId: new OrderId(orderId), paymentId: new PaymentId(paymentId), acceptedTermsOfSale: new AcceptedTermsOfSale(acceptedTermsOfSale), customerName: new CustomerName(customerName), customerEmail: new Email(customerEmail), accountId },
    };
  }
}

function withName(customerName: string | undefined): { customerName?: string } {
  return customerName === undefined ? {} : { customerName };
}
