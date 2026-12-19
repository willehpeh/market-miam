import { CustomerEmails } from './customer-emails';
import { OrderReceived, OrderReceivedSnapshot } from './order-received';

export class InMemoryCustomerEmails implements CustomerEmails {
  private readonly sent: OrderReceivedSnapshot[] = [];

  async orderReceived(email: OrderReceived): Promise<void> {
    const sending = email.value();
    if (!this.sent.some(({ orderId }) => orderId === sending.orderId)) {
      this.sent.push(sending);
    }
  }

  received(): OrderReceivedSnapshot[] {
    return [...this.sent];
  }
}
