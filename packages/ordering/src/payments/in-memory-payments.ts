import { Email, Url } from '@market-miam/common';
import { AcceptedTermsOfSale, Amount, CustomerName, OrderId, OrderLine, OrderLineSnapshot, PaymentId, VendorMarketDay } from '../order';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { CheckoutId } from './checkout-id';
import { PaymentNotTakenError } from './payment-not-taken.error';
import { PaymentsUnreachableError } from './payments-unreachable.error';
import { Checkout, CompletedCheckout, PaidOrder, Payments } from './payments';

type StartedCheckout = {
  accountId: string;
  orderId: string;
  vendorId: string;
  marketId: string;
  date: string;
  lines: OrderLineSnapshot[];
  expiresAt: string;
  acceptedTermsOfSale: string;
  customerName?: string;
  successAddress: string;
  cancelAddress: string;
};

type Hold = { accountId: string; paymentId: string };

export type CompletedPage = {
  vendorId: string;
  order: {
    orderId: string;
    marketId: string;
    date: string;
    lines: OrderLineSnapshot[];
    paymentId: string;
    acceptedTermsOfSale: string;
    customerName?: string;
    customerEmail: string;
  };
};

export class InMemoryPayments implements Payments {
  private readonly completedPages = new Map<string, CompletedPage>();
  private readonly startedCheckouts = new Map<string, StartedCheckout>();
  private readonly captured: Hold[] = [];
  private readonly released: Hold[] = [];
  private readonly refunded: Hold[] = [];
  private reachable = true;

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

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

  async startCheckout(accountId: PaymentAccountId, { orderId, marketDay, lines, expiresAt, acceptedTermsOfSale, customerName, successAddress, cancelAddress }: Checkout): Promise<Url> {
    const address = `https://checkout.stripe.test/${this.startedCheckouts.size + 1}`;
    this.startedCheckouts.set(address, { accountId: accountId.value(), ...marketDay.value(), orderId: orderId.value(), lines: lines.map((line) => line.snapshot()), expiresAt: expiresAt.value(), acceptedTermsOfSale: acceptedTermsOfSale.value(), ...withName(customerName.value()), successAddress: successAddress.value(), cancelAddress: cancelAddress.value() });
    return new Url(address);
  }

  async capture(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void> {
    this.refuseIfUnreachable();
    if (this.released.some((hold) => hold.paymentId === paymentId.value())) {
      return;
    }
    this.captured.push({ accountId: accountId.value(), paymentId: paymentId.value() });
  }

  async release(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void> {
    this.refuseIfUnreachable();
    this.released.push({ accountId: accountId.value(), paymentId: paymentId.value() });
  }

  async refund(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void> {
    this.refuseIfUnreachable();
    this.refunded.push({ accountId: accountId.value(), paymentId: paymentId.value() });
  }

  async orderOf(_accountId: PaymentAccountId, paymentId: PaymentId): Promise<PaidOrder> {
    const page = this.pageOf(paymentId);
    const { orderId, marketId, date } = page.order;
    return { marketDay: VendorMarketDay.from({ vendorId: page.vendorId, marketId, date }), orderId: new OrderId(orderId) };
  }

  async amountTaken(_accountId: PaymentAccountId, paymentId: PaymentId): Promise<Amount> {
    const page = this.pageOf(paymentId);
    if (!this.captured.some((hold) => hold.paymentId === paymentId.value())) {
      throw new PaymentNotTakenError(paymentId);
    }
    return new Amount(page.order.lines.map(OrderLine.from).reduce((total, line) => total + line.total(), 0));
  }

  capturedPayments(): Hold[] {
    return [...this.captured];
  }

  releasedHolds(): Hold[] {
    return [...this.released];
  }

  refundedPayments(): Hold[] {
    return [...this.refunded];
  }

  checkoutAt(address: string): StartedCheckout | undefined {
    return this.startedCheckouts.get(address);
  }

  async completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout> {
    const page = this.completedPages.get(checkoutId.value());
    if (!page) {
      throw new Error(`No completed checkout ${checkoutId.value()}`);
    }
    const { orderId, marketId, date, lines, paymentId, acceptedTermsOfSale, customerName, customerEmail } = page.order;
    return {
      marketDay: VendorMarketDay.from({ vendorId: page.vendorId, marketId, date }),
      order: {
        orderId: new OrderId(orderId),
        lines: lines.map(OrderLine.from),
        paymentId: new PaymentId(paymentId),
        accountId,
        acceptedTermsOfSale: new AcceptedTermsOfSale(acceptedTermsOfSale),
        customerName: new CustomerName(customerName),
        customerEmail: new Email(customerEmail),
      },
    };
  }

  private pageOf(paymentId: PaymentId): CompletedPage {
    const page = [...this.completedPages.values()].find(({ order }) => order.paymentId === paymentId.value());
    if (!page) {
      throw new Error(`No payment ${paymentId.value()}`);
    }
    return page;
  }

  private refuseIfUnreachable(): void {
    if (!this.reachable) {
      throw new PaymentsUnreachableError();
    }
  }
}

function withName(customerName: string | undefined): { customerName?: string } {
  return customerName === undefined ? {} : { customerName };
}
