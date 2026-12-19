import { CustomerEmails } from './customer-emails';
import { OrderEnded, OrderEndedSnapshot } from './order-ended';
import { OrderReceived, OrderReceivedSnapshot } from './order-received';

export class InMemoryCustomerEmails implements CustomerEmails {
  private readonly delivered: (OrderReceivedSnapshot | OrderEndedSnapshot)[] = [];

  async orderReceived(email: OrderReceived): Promise<void> {
    const sending = email.value();
    if (!this.delivered.some(({ orderId }) => orderId === sending.orderId)) {
      this.delivered.push(sending);
    }
  }

  async orderEnded(email: OrderEnded): Promise<void> {
    this.delivered.push(email.value());
  }

  sent(): (OrderReceivedSnapshot | OrderEndedSnapshot)[] {
    return [...this.delivered];
  }
}
