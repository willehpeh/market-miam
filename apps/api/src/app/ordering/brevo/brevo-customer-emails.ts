import { CustomerEmails, OrderEmailSnapshot, OrderEnded, OrderHandedOverWithoutCode, OrderLeftUncollected, OrderPaid, OrderReceived, OrderRefunded, ReceiptIssued, RefundMade } from '@market-miam/ordering';
import { BrevoOutbox } from './brevo-outbox';
import { BrevoEmail, EmailWords } from './brevo-email';
import { OrderEndedEmail } from './order-ended-email';
import { OrderHandedOverWithoutCodeEmail } from './order-handed-over-without-code-email';
import { OrderLeftUncollectedEmail } from './order-left-uncollected-email';
import { OrderPaidEmail } from './order-paid-email';
import { OrderReceivedEmail } from './order-received-email';
import { OrderRefundedEmail } from './order-refunded-email';
import { ReceiptIssuedEmail } from './receipt-issued-email';
import { RefundMadeEmail } from './refund-made-email';

export class BrevoCustomerEmails implements CustomerEmails {
  constructor(private readonly outbox: BrevoOutbox) {}

  async orderReceived(received: OrderReceived): Promise<void> {
    const snapshot = received.value();
    await this.outbox.send(this.fromTheStall('order-received', snapshot, new OrderReceivedEmail(snapshot)));
  }

  async orderEnded(ended: OrderEnded): Promise<void> {
    const snapshot = ended.value();
    await this.outbox.send(this.fromTheStall('order-ended', snapshot, new OrderEndedEmail(snapshot)));
  }

  async orderPaid(paid: OrderPaid): Promise<void> {
    const snapshot = paid.value();
    await this.outbox.send(this.fromTheStall('order-paid', snapshot, new OrderPaidEmail(snapshot)));
  }

  async orderHandedOverWithoutCode(handedOver: OrderHandedOverWithoutCode): Promise<void> {
    const snapshot = handedOver.value();
    await this.outbox.send(this.fromTheStall('order-handed-over-without-code', snapshot, new OrderHandedOverWithoutCodeEmail(snapshot)));
  }

  async orderLeftUncollected(leftUncollected: OrderLeftUncollected): Promise<void> {
    const snapshot = leftUncollected.value();
    await this.outbox.send(this.fromTheStall('order-left-uncollected', snapshot, new OrderLeftUncollectedEmail(snapshot)));
  }

  async orderRefunded(refunded: OrderRefunded): Promise<void> {
    const snapshot = refunded.value();
    await this.outbox.send(this.fromTheStall('order-refunded', snapshot, new OrderRefundedEmail(snapshot), snapshot.refundId));
  }

  async refundMade(made: RefundMade): Promise<void> {
    const snapshot = made.value();
    await this.outbox.send(this.fromTheStall('refund-made', snapshot, new RefundMadeEmail(snapshot), snapshot.refundId));
  }

  async receiptIssued(issued: ReceiptIssued): Promise<void> {
    const snapshot = issued.value();
    await this.outbox.send(this.fromTheStall('receipt-issued', snapshot, new ReceiptIssuedEmail(snapshot)));
  }

  private fromTheStall(kind: string, { orderId, to, stall }: OrderEmailSnapshot, words: EmailWords, ...alsoKeyedBy: string[]): BrevoEmail {
    return new BrevoEmail(kind, { orderId, to, from: stall }, words, ...alsoKeyedBy);
  }
}
