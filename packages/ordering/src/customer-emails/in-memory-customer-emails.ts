import { CustomerEmails } from './customer-emails';
import { OrderEnded, OrderEndedSnapshot } from './order-ended';
import { OrderEmailSnapshot } from './order-email';
import { OrderHandedOverWithoutCode } from './order-handed-over-without-code';
import { OrderLeftUncollected } from './order-left-uncollected';
import { OrderPaid, OrderPaidSnapshot } from './order-paid';
import { OrderReceived, OrderReceivedSnapshot } from './order-received';
import { OrderRefunded, OrderRefundedSnapshot } from './order-refunded';
import { RefundMade, RefundMadeSnapshot } from './refund-made';

type SentEmail = OrderReceivedSnapshot | OrderEndedSnapshot | OrderPaidSnapshot | OrderEmailSnapshot | OrderRefundedSnapshot | RefundMadeSnapshot;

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
    this.deliverOnce('order-refunded', refunded, `${refunded.orderId}/order-refunded/${refunded.refundId}`);
  }

  async refundMade(email: RefundMade): Promise<void> {
    const made = email.value();
    this.deliverOnce('refund-made', made, `${made.orderId}/refund-made/${made.refundId}`);
  }

  sent(kind?: string): SentEmail[] {
    return [...this.delivered.values()].filter((sent) => kind === undefined || sent.kind === kind).map(({ email }) => email);
  }

  private deliverOnce(kind: string, email: SentEmail, key = `${email.orderId}/${kind}`): void {
    if (!this.delivered.has(key)) {
      this.delivered.set(key, { kind, email });
    }
  }
}
