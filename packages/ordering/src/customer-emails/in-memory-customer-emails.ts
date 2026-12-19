import { CustomerEmails } from './customer-emails';
import { OrderReceived, OrderReceivedSnapshot } from './order-received';

export class InMemoryCustomerEmails implements CustomerEmails {
  private readonly delivered: OrderReceivedSnapshot[] = [];

  async orderReceived(email: OrderReceived): Promise<void> {
    const sending = email.value();
    if (!this.delivered.some(({ orderId }) => orderId === sending.orderId)) {
      this.delivered.push(sending);
    }
  }

  sent(): OrderReceivedSnapshot[] {
    return [...this.delivered];
  }
}
