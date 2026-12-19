import { CustomerEmails } from './customer-emails';
import { OrderEnded, OrderEndedSnapshot } from './order-ended';
import { OrderPaid, OrderPaidSnapshot } from './order-paid';
import { OrderReceived, OrderReceivedSnapshot } from './order-received';

export class InMemoryCustomerEmails implements CustomerEmails {
  private readonly delivered = new Map<string, OrderReceivedSnapshot | OrderEndedSnapshot | OrderPaidSnapshot>();

  async orderReceived(email: OrderReceived): Promise<void> {
    this.deliverOnce('order-received', email.value());
  }

  async orderEnded(email: OrderEnded): Promise<void> {
    this.deliverOnce('order-ended', email.value());
  }

  async orderPaid(email: OrderPaid): Promise<void> {
    this.deliverOnce('order-paid', email.value());
  }

  sent(): (OrderReceivedSnapshot | OrderEndedSnapshot | OrderPaidSnapshot)[] {
    return [...this.delivered.values()];
  }

  private deliverOnce(kind: string, email: OrderReceivedSnapshot | OrderEndedSnapshot | OrderPaidSnapshot): void {
    const key = `${email.orderId}/${kind}`;
    if (!this.delivered.has(key)) {
      this.delivered.set(key, email);
    }
  }
}
