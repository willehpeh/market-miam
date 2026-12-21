import { isDeepStrictEqual } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Query } from '@nestjs/cqrs';
import { Email, Instant, Url } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { Amount, OrderId, OrderToAnswer, OrderToAnswerSnapshot, VendorEmails } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';
import { FindVendorLegalIdentity } from '@market-miam/vendors';
import { FAKE_BREVO_KEY, FakeBrevo } from '../../testing/fake-brevo';
import { BrevoApi } from './brevo-api';
import { CustomerEmailWords } from './brevo-email';
import { BrevoKey } from './brevo-key';
import { EmailPage } from './email-page';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const LIVE_SCREEN = 'https://vendor.marketmiam.test/dashboard/market/belleville/2026-11-21';

const orderToAnswer = (orderId = 'order-id'): OrderToAnswer =>
  new OrderToAnswer(new VendorId('vendor-1'), new OrderId(orderId), 3, new Amount(2200), new Instant('2026-11-21T11:52:00.000Z'), new Url(LIVE_SCREEN));

class StubQueryGateway implements QueryGateway {
  constructor(private readonly legalContact?: string) {}

  async execute<R>(query: Query<R>): Promise<R> {
    const known = isDeepStrictEqual(query, new FindVendorLegalIdentity('vendor-1')) && this.legalContact !== undefined;
    return (known ? { contactEmail: this.legalContact } : undefined) as R;
  }
}

class OrderToAnswerEmail implements CustomerEmailWords {
  private readonly page: EmailPage;

  constructor(toAnswer: OrderToAnswerSnapshot) {
    this.page = new EmailPage('Nouvelle commande', [], 'Répondre à la commande', toAnswer.liveScreen);
  }

  subject(): string {
    return 'Nouvelle commande';
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}

class BrevoVendorEmails implements VendorEmails {
  constructor(
    readonly api: BrevoApi,
    readonly sender: Email,
    readonly queries: QueryGateway,
  ) {}

  async orderToAnswer(): Promise<void> {
    return;
  }
}

describe('BrevoVendorEmails on FakeBrevo', () => {
  let brevo: FakeBrevo;
  let api: BrevoApi;

  beforeEach(async () => {
    brevo = new FakeBrevo();
    api = new BrevoApi(new Url(await brevo.start()), new BrevoKey(FAKE_BREVO_KEY));
  });

  afterEach(async () => {
    await brevo.stop();
  });

  const emailsFor = (legalContact?: string): VendorEmails => new BrevoVendorEmails(api, new Email('commandes@marketmiam.fr'), new StubQueryGateway(legalContact));

  it('sends the order to answer to the vendor’s legal contact, as Vendors answers it', async () => {
    await emailsFor('contact@chezmarie.test').orderToAnswer(orderToAnswer());

    expect(brevo.sent().map(({ to }) => to)).toEqual([[{ email: 'contact@chezmarie.test' }]]);
  });

  it('sends nothing for a vendor with no legal identity left', async () => {
    await expect(emailsFor().orderToAnswer(orderToAnswer())).resolves.toBeUndefined();

    expect(brevo.sent()).toEqual([]);
  });

  it('sends it from Market Miam’s name, with no reply address, under a key of its own', async () => {
    const email = new OrderToAnswerEmail(orderToAnswer().value());

    await emailsFor('contact@chezmarie.test').orderToAnswer(orderToAnswer());

    expect(brevo.sent()).toEqual([{
      sender: { name: 'Market Miam', email: 'commandes@marketmiam.fr' },
      to: [{ email: 'contact@chezmarie.test' }],
      subject: email.subject(),
      textContent: email.text(),
      htmlContent: email.html(),
      headers: { idempotencyKey: expect.stringMatching(UUID) },
      tags: ['order-to-answer'],
    }]);
  });

  it('sends one order’s email once, and another order’s under its own key', async () => {
    const emails = emailsFor('contact@chezmarie.test');
    await emails.orderToAnswer(orderToAnswer('order-1'));

    await emails.orderToAnswer(orderToAnswer('order-1'));
    await emails.orderToAnswer(orderToAnswer('order-2'));

    expect(brevo.sent()).toHaveLength(2);
  });
});
