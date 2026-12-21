import { Email } from '@market-miam/common';
import { BrevoAnswers } from './brevo-answer';
import { BrevoApi } from './brevo-api';
import { BrevoEmail } from './brevo-email';

export class BrevoOutbox {
  constructor(
    private readonly api: BrevoApi,
    private readonly sender: Email,
  ) {}

  async send(email: BrevoEmail): Promise<void> {
    const answer = await BrevoAnswers.readFrom(await this.api.send(email.sentBy(this.sender)));
    answer.recordIfRefused(email.about());
  }
}
