import { QueryGateway } from '@market-miam/event-sourcing';
import { OrderToAnswer, VendorEmails } from '@market-miam/ordering';
import { FindVendorLegalIdentity } from '@market-miam/vendors';
import { BrevoEmail } from './brevo-email';
import { BrevoOutbox } from './brevo-outbox';
import { OrderToAnswerEmail } from './order-to-answer-email';

const MARKET_MIAM = { name: 'Market Miam' };

export class BrevoVendorEmails implements VendorEmails {
  constructor(
    private readonly outbox: BrevoOutbox,
    private readonly queries: QueryGateway,
  ) {}

  async orderToAnswer(toAnswer: OrderToAnswer): Promise<void> {
    const snapshot = toAnswer.value();
    const identity = await this.queries.execute(new FindVendorLegalIdentity(snapshot.vendorId));
    const sending = identity.map(({ contactEmail }) =>
      this.outbox.send(new BrevoEmail('order-to-answer', { orderId: snapshot.orderId, to: contactEmail, from: MARKET_MIAM }, new OrderToAnswerEmail(snapshot))),
    );
    await sending.orElse(() => undefined);
  }
}
