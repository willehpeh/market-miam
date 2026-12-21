import { OrderToAnswer, OrderToAnswerSnapshot } from './order-to-answer';
import { VendorEmails } from './vendor-emails';

export class InMemoryVendorEmails implements VendorEmails {
  private readonly delivered = new Map<string, OrderToAnswerSnapshot>();

  async orderToAnswer(email: OrderToAnswer): Promise<void> {
    const toAnswer = email.value();
    if (!this.delivered.has(toAnswer.orderId)) {
      this.delivered.set(toAnswer.orderId, toAnswer);
    }
  }

  sent(): OrderToAnswerSnapshot[] {
    return [...this.delivered.values()];
  }
}
