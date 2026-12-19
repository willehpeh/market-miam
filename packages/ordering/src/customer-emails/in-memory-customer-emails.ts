import { CustomerEmails } from './customer-emails';
import { OrderReceived, OrderReceivedSnapshot } from './order-received';

export class InMemoryCustomerEmails implements CustomerEmails {
  private readonly sent: OrderReceivedSnapshot[] = [];

  async orderReceived(email: OrderReceived): Promise<void> {
    this.sent.push(email.value());
  }

  received(): OrderReceivedSnapshot[] {
    return [...this.sent];
  }
}
