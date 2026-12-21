import { CustomerEmails } from './customer-emails';
import { OrderEnded, OrderEndedSnapshot } from './order-ended';
import { OrderEmailSnapshot } from './order-email';
import { OrderHandedOverWithoutCode } from './order-handed-over-without-code';
import { OrderLeftUncollected } from './order-left-uncollected';
import { OrderPaid, OrderPaidSnapshot } from './order-paid';
import { OrderReceived, OrderReceivedSnapshot } from './order-received';
import { OrderRefunded } from './order-refunded';
import { RefundEmailSnapshot } from './refund-email';
import { ReceiptIssued, ReceiptIssuedSnapshot } from './receipt-issued';
import { RefundMade } from './refund-made';

type SentEmail = OrderReceivedSnapshot | OrderEndedSnapshot | OrderPaidSnapshot | OrderEmailSnapshot | RefundEmailSnapshot | ReceiptIssuedSnapshot;

export class InMemoryCustomerEmails implements CustomerEmails {
  private readonly delivered = new Map<string, { kind: string; email: SentEmail }>();

  async orderReceived(email: OrderReceived): Promise<void> {
    this.deliverOnce('order-received', email.value());
  }

  async orderEnded(email: OrderEnded): Promise<void> {
    this.deliverOnce('order-ended', email.value());
  }

  async orderPaid(email: OrderPaid): Promise<void> {
    this.deliverOnce('order-paid', email.value());
  }

  async orderHandedOverWithoutCode(email: OrderHandedOverWithoutCode): Promise<void> {
    this.deliverOnce('order-handed-over-without-code', email.value());
  }

  async orderLeftUncollected(email: OrderLeftUncollected): Promise<void> {
    this.deliverOnce('order-left-uncollected', email.value());
  }

  async orderRefunded(email: OrderRefunded): Promise<void> {
    const refunded = email.value();
    this.deliverOnce('order-refunded', refunded, refunded.refundId);
  }

  async refundMade(email: RefundMade): Promise<void> {
    const made = email.value();
    this.deliverOnce('refund-made', made, made.refundId);
  }

  async receiptIssued(email: ReceiptIssued): Promise<void> {
    this.deliverOnce('receipt-issued', email.value());
  }

  sent(kind?: string): SentEmail[] {
    return [...this.delivered.values()].filter((sent) => kind === undefined || sent.kind === kind).map(({ email }) => email);
  }

  private deliverOnce(kind: string, email: SentEmail, ...alsoKeyedBy: string[]): void {
    const key = [email.orderId, kind, ...alsoKeyedBy].join('/');
    if (!this.delivered.has(key)) {
      this.delivered.set(key, { kind, email });
    }
  }
}
