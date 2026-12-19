import { CustomerEmails } from './customer-emails';
import { OrderEnded, OrderEndedSnapshot } from './order-ended';
import { OrderReceived, OrderReceivedSnapshot } from './order-received';

export class InMemoryCustomerEmails implements CustomerEmails {
  private readonly delivered = new Map<string, OrderReceivedSnapshot | OrderEndedSnapshot>();

  async orderReceived(email: OrderReceived): Promise<void> {
    this.deliverOnce('order-received', email.value());
  }

  async orderEnded(email: OrderEnded): Promise<void> {
    this.deliverOnce('order-ended', email.value());
  }

  sent(): (OrderReceivedSnapshot | OrderEndedSnapshot)[] {
    return [...this.delivered.values()];
  }

  private deliverOnce(kind: string, email: OrderReceivedSnapshot | OrderEndedSnapshot): void {
    const key = `${email.orderId}/${kind}`;
    if (!this.delivered.has(key)) {
      this.delivered.set(key, email);
    }
  }
}
