import { Email, Url } from '@market-miam/common';
import { AcceptedTermsOfSale, Amount, CustomerName, DisputeId, OrderId, OrderLine, OrderLineSnapshot, PaymentId, RefundId, VendorMarketDay } from '../order';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { CaptureRefusedError } from './capture-refused.error';
import { CheckoutId } from './checkout-id';
import { PaymentNotTakenError } from './payment-not-taken.error';
import { PaymentsUnreachableError } from './payments-unreachable.error';
import { RefundRefusedError } from './refund-refused.error';
import { ReleaseRefusedError } from './release-refused.error';
import { Capture, Checkout, CompletedCheckout, DisputeState, IssuedRefund, PaidOrder, Payments, RaisedDispute, RefundState } from './payments';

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

export type ShownRefund = { refundId: string; paymentId: string; amount: number; state: RefundState };

export type ShownDispute = { disputeId: string; paymentId: string; amount: number; state: DisputeState };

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
  private readonly refunds = new Map<string, ShownRefund>();
  private readonly disputes = new Map<string, ShownDispute>();
  private readonly disputing = new Set<string>();
  private readonly declined = new Set<string>();
  private reachable = true;
  private checkoutsAnsweredTogether: (() => void)[] = [];
  private checkoutsToAnswerTogether = 0;

  answerCheckoutsTogether(count: number): void {
    this.checkoutsToAnswerTogether = count;
  }

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  declineCapturesOf(paymentId: string): void {
    this.declined.add(paymentId);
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

  payDisputingAt(address: Url, customerEmail: string): CheckoutId {
    const checkoutId = this.payAt(address, customerEmail);
    this.disputing.add(this.pageAt(checkoutId).order.paymentId);
    return checkoutId;
  }

  showRefund(refund: ShownRefund): void {
    this.refunds.set(refund.refundId, refund);
  }

  showDispute(dispute: ShownDispute): void {
    this.disputes.set(dispute.disputeId, dispute);
  }

  refundOf(paymentId: PaymentId): RefundId {
    const refund = [...this.refunds.values()].find((shown) => shown.paymentId === paymentId.value());
    if (!refund) {
      throw new Error(`No refund of ${paymentId.value()}`);
    }
    return new RefundId(refund.refundId);
  }

  disputeOf(paymentId: PaymentId): DisputeId {
    const dispute = [...this.disputes.values()].find((shown) => shown.paymentId === paymentId.value());
    if (!dispute) {
      throw new Error(`No dispute of ${paymentId.value()}`);
    }
    return new DisputeId(dispute.disputeId);
  }

  async startCheckout(accountId: PaymentAccountId, { orderId, marketDay, lines, expiresAt, acceptedTermsOfSale, customerName, successAddress, cancelAddress }: Checkout): Promise<Url> {
    this.refuseIfUnreachable();
    const address = `https://checkout.stripe.test/${this.startedCheckouts.size + 1}`;
    this.startedCheckouts.set(address, { accountId: accountId.value(), ...marketDay.value(), orderId: orderId.value(), lines: lines.map((line) => line.snapshot()), expiresAt: expiresAt.value(), acceptedTermsOfSale: acceptedTermsOfSale.value(), ...withName(customerName.value()), successAddress: successAddress.value(), cancelAddress: cancelAddress.value() });
    return new Url(address);
  }

  async capture(accountId: PaymentAccountId, paymentId: PaymentId): Promise<Capture> {
    this.refuseIfUnreachable();
    if (this.released.some((hold) => hold.paymentId === paymentId.value())) {
      throw new CaptureRefusedError(paymentId);
    }
    if (this.declined.has(paymentId.value())) {
      return 'declined';
    }
    this.captured.push({ accountId: accountId.value(), paymentId: paymentId.value() });
    if (this.disputing.has(paymentId.value())) {
      this.showDispute({ disputeId: `du_${this.disputes.size + 1}`, paymentId: paymentId.value(), amount: this.totalOf(paymentId), state: 'open' });
    }
    return 'captured';
  }

  async release(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void> {
    this.refuseIfUnreachable();
    if (this.captured.some((hold) => hold.paymentId === paymentId.value())) {
      throw new ReleaseRefusedError(paymentId);
    }
    this.released.push({ accountId: accountId.value(), paymentId: paymentId.value() });
  }

  async refund(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void> {
    this.refuseIfUnreachable();
    if (this.refunded.some((hold) => hold.paymentId === paymentId.value())) {
      return;
    }
    if (!this.captured.some((hold) => hold.paymentId === paymentId.value())) {
      throw new RefundRefusedError(paymentId);
    }
    this.refunded.push({ accountId: accountId.value(), paymentId: paymentId.value() });
    this.showRefund({ refundId: `re_${this.refunds.size + 1}`, paymentId: paymentId.value(), amount: this.totalOf(paymentId), state: 'refunded' });
  }

  async orderOf(_accountId: PaymentAccountId, paymentId: PaymentId): Promise<PaidOrder> {
    const page = this.pageOf(paymentId);
    const { orderId, marketId, date } = page.order;
    return { marketDay: VendorMarketDay.from({ vendorId: page.vendorId, marketId, date }), orderId: new OrderId(orderId) };
  }

  async amountTaken(_accountId: PaymentAccountId, paymentId: PaymentId): Promise<Amount> {
    const total = this.totalOf(paymentId);
    if (!this.captured.some((hold) => hold.paymentId === paymentId.value())) {
      throw new PaymentNotTakenError(paymentId);
    }
    return new Amount(total);
  }

  async issuedRefund(_accountId: PaymentAccountId, refundId: RefundId): Promise<IssuedRefund> {
    const refund = this.refunds.get(refundId.value());
    if (!refund) {
      throw new Error(`No refund ${refundId.value()}`);
    }
    return { payment: new PaymentId(refund.paymentId), amount: new Amount(refund.amount), state: refund.state };
  }

  async raisedDispute(_accountId: PaymentAccountId, disputeId: DisputeId): Promise<RaisedDispute> {
    const dispute = this.disputes.get(disputeId.value());
    if (!dispute) {
      throw new Error(`No dispute ${disputeId.value()}`);
    }
    return { payment: new PaymentId(dispute.paymentId), amount: new Amount(dispute.amount), state: dispute.state };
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
    await this.inTurnWithTheOthers();
    const page = this.pageAt(checkoutId);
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

  private pageAt(checkoutId: CheckoutId): CompletedPage {
    const page = this.completedPages.get(checkoutId.value());
    if (!page) {
      throw new Error(`No completed checkout ${checkoutId.value()}`);
    }
    return page;
  }

  private totalOf(paymentId: PaymentId): number {
    return this.pageOf(paymentId).order.lines.map(OrderLine.from).reduce((total, line) => total + line.total(), 0);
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

  private inTurnWithTheOthers(): Promise<void> {
    if (this.checkoutsToAnswerTogether === 0) {
      return Promise.resolve();
    }
    return new Promise((answer) => {
      this.checkoutsAnsweredTogether.push(answer);
      if (this.checkoutsAnsweredTogether.length === this.checkoutsToAnswerTogether) {
        this.checkoutsAnsweredTogether.forEach((waiting) => waiting());
        this.checkoutsAnsweredTogether = [];
        this.checkoutsToAnswerTogether = 0;
      }
    });
  }
}

function withName(customerName: string | undefined): { customerName?: string } {
  return customerName === undefined ? {} : { customerName };
}
