import { Email } from '@market-miam/common';
import { CustomerEmails, OrderEnded, OrderReceived } from '@market-miam/ordering';
import { BrevoAnswers } from './brevo-answer';
import { BrevoApi } from './brevo-api';
import { OrderEndedEmail } from './order-ended-email';
import { OrderReceivedEmail } from './order-received-email';

export class BrevoCustomerEmails implements CustomerEmails {
  constructor(
    private readonly api: BrevoApi,
    private readonly sender: Email,
  ) {}

  async orderReceived(received: OrderReceived): Promise<void> {
    const snapshot = received.value();
    const answer = await BrevoAnswers.readFrom(await this.api.send(new OrderReceivedEmail(snapshot).sentBy(this.sender)));
    answer.recordIfRefused({ 'order.id': snapshot.orderId, 'email.kind': 'order-received' });
  }

  async orderEnded(ended: OrderEnded): Promise<void> {
    const snapshot = ended.value();
    const answer = await BrevoAnswers.readFrom(await this.api.send(new OrderEndedEmail(snapshot).sentBy(this.sender)));
    answer.recordIfRefused({ 'order.id': snapshot.orderId, 'email.kind': 'order-ended' });
  }
}
