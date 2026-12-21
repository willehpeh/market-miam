import { Email } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { OrderToAnswer, VendorEmails } from '@market-miam/ordering';
import { FindVendorLegalIdentity } from '@market-miam/vendors';
import { BrevoAnswers } from './brevo-answer';
import { BrevoApi } from './brevo-api';
import { BrevoEmail } from './brevo-email';
import { OrderToAnswerEmail } from './order-to-answer-email';

const MARKET_MIAM = { name: 'Market Miam' };

export class BrevoVendorEmails implements VendorEmails {
  constructor(
    private readonly api: BrevoApi,
    private readonly sender: Email,
    private readonly queries: QueryGateway,
  ) {}

  async orderToAnswer(toAnswer: OrderToAnswer): Promise<void> {
    const snapshot = toAnswer.value();
    const identity = await this.queries.execute(new FindVendorLegalIdentity(snapshot.vendorId));
    if (identity === undefined) {
      return;
    }
    const email = new BrevoEmail('order-to-answer', { orderId: snapshot.orderId, to: identity.contactEmail, from: MARKET_MIAM }, new OrderToAnswerEmail(snapshot));
    const answer = await BrevoAnswers.readFrom(await this.api.send(email.sentBy(this.sender)));
    answer.recordIfRefused(email.about());
  }
}
