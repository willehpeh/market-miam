import { Email } from '@market-miam/common';
import { BrevoApi } from './brevo-api';
import { OutgoingEmail } from './brevo-email';
import { BrevoRefusal } from './brevo-refusal';

export class BrevoOutbox {
  constructor(
    private readonly api: BrevoApi,
    private readonly sender: Email,
  ) {}

  async send(email: OutgoingEmail): Promise<void> {
    const response = await this.api.send(email.sentBy(this.sender));
    if (response.ok) {
      return;
    }
    const refusal = await BrevoRefusal.readFrom(response);
    if (!refusal.isOfAnEmailAlreadySent()) {
      throw refusal.asError();
    }
  }
}
