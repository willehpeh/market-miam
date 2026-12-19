import { Email } from '@market-miam/common';
import { CustomerEmails, OrderEnded, OrderHandedOverWithoutCode, OrderLeftUncollected, OrderPaid, OrderReceived } from '@market-miam/ordering';
import { BrevoAnswers } from './brevo-answer';
import { BrevoApi } from './brevo-api';
import { BrevoEmail } from './brevo-email';
import { OrderEndedEmail } from './order-ended-email';
import { OrderPaidEmail } from './order-paid-email';
import { OrderReceivedEmail } from './order-received-email';

export class BrevoCustomerEmails implements CustomerEmails {
  constructor(
    private readonly api: BrevoApi,
    private readonly sender: Email,
  ) {}

  async orderReceived(received: OrderReceived): Promise<void> {
    const snapshot = received.value();
    await this.send(new BrevoEmail('order-received', snapshot, new OrderReceivedEmail(snapshot)));
  }

  async orderEnded(ended: OrderEnded): Promise<void> {
    const snapshot = ended.value();
    await this.send(new BrevoEmail('order-ended', snapshot, new OrderEndedEmail(snapshot)));
  }

  async orderPaid(paid: OrderPaid): Promise<void> {
    const snapshot = paid.value();
    await this.send(new BrevoEmail('order-paid', snapshot, new OrderPaidEmail(snapshot)));
  }

  async orderHandedOverWithoutCode(_handedOver: OrderHandedOverWithoutCode): Promise<void> {
    return;
  }

  async orderLeftUncollected(_leftUncollected: OrderLeftUncollected): Promise<void> {
    return;
  }

  private async send(email: BrevoEmail): Promise<void> {
    const answer = await BrevoAnswers.readFrom(await this.api.send(email.sentBy(this.sender)));
    answer.recordIfRefused(email.about());
  }
}
