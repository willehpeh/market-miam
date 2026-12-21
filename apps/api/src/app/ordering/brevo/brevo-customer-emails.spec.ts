import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Email, Instant, Url } from '@market-miam/common';
import { Amount, CollectionCode, CustomerEmailsUnreachableError, IdentifiedSeller, OrderEmail, OrderEnded, OrderHandedOverWithoutCode, OrderId, OrderLeftUncollected, OrderPaid, OrderReceived, OrderRefunded, Receipt, ReceiptIssued, ReceiptIssuedSnapshot, RefundEmail, RefundId, RefundMade, Stall, Subdomain, VendorMarketDay } from '@market-miam/ordering';
import { FAKE_BREVO_KEY, FakeBrevo } from '../../testing/fake-brevo';
import { registerSpanCapture } from '../../testing/span-capture';
import { BrevoApi } from './brevo-api';
import { BrevoCustomerEmails } from './brevo-customer-emails';
import { CustomerEmailWords } from './brevo-email';
import { EmailPage } from './email-page';
import { BrevoKey } from './brevo-key';
import { OrderEndedEmail } from './order-ended-email';
import { OrderHandedOverWithoutCodeEmail } from './order-handed-over-without-code-email';
import { OrderLeftUncollectedEmail } from './order-left-uncollected-email';
import { OrderPaidEmail } from './order-paid-email';
import { OrderReceivedEmail } from './order-received-email';
import { OrderRefundedEmail } from './order-refunded-email';
import { RefundMadeEmail } from './refund-made-email';

const exporter = registerSpanCapture();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const CHEZ_MARIE = new Stall('Chez Marie', 'Marché de Belleville', new Subdomain('chez-marie'), new Email('contact@chezmarie.test'));

const BELLEVILLE = VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'belleville', date: '2026-11-21' });

const orderEmail = (orderId = 'order-id', stall = CHEZ_MARIE): OrderEmail =>
  new OrderEmail(
    new OrderId(orderId),
    new Email('customer@example.test'),
    stall,
    BELLEVILLE,
    new Url(`https://chez-marie.marketmiam.test/commande/belleville/2026-11-21/${orderId}`),
  );

const orderReceived = (orderId = 'order-id', stall = CHEZ_MARIE): OrderReceived =>
  new OrderReceived(orderEmail(orderId, stall), new Instant('2026-11-21T11:52:00.000Z'));

const orderEnded = (): OrderEnded => new OrderEnded(orderEmail(), 'refused');

const orderPaid = (): OrderPaid => new OrderPaid(orderEmail(), new CollectionCode('654321'));

const orderRefunded = (refundId = 're_full'): OrderRefunded => new OrderRefunded(new RefundEmail(orderEmail(), new RefundId(refundId), new Amount(1850)));

const refundMade = (refundId = 're_part'): RefundMade => new RefundMade(new RefundEmail(orderEmail(), new RefundId(refundId), new Amount(450)));

const receiptIssued = (): ReceiptIssued =>
  new ReceiptIssued(
    orderEmail(),
    new IdentifiedSeller({ legalName: 'Marie Dupont EI', address: '12 rue des Halles, 75001 Paris', siret: '12345678900012' }),
    new Receipt({ number: 3, placedAt: '2026-11-21T11:42:00.000Z', lines: [{ dishId: 'dish-a', name: 'Dish', quantity: 2, unitPrice: 1100, vatBasisPoints: 1000 }] }),
  );

class ReceiptIssuedEmail implements CustomerEmailWords {
  private readonly page: EmailPage;

  constructor(private readonly issued: ReceiptIssuedSnapshot) {
    this.page = new EmailPage('Reçu', [], 'Voir ma commande', issued.statusPage);
  }

  subject(): string {
    return `Reçu · ${this.issued.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}

describe('BrevoCustomerEmails on FakeBrevo', () => {
  let brevo: FakeBrevo;
  let emails: BrevoCustomerEmails;

  beforeEach(async () => {
    exporter.reset();
    brevo = new FakeBrevo();
    const api = new BrevoApi(new Url(await brevo.start()), new BrevoKey(FAKE_BREVO_KEY));
    emails = new BrevoCustomerEmails(api, new Email('commandes@marketmiam.fr'));
  });

  afterEach(async () => {
    await brevo.stop();
  });

  it('sends the order received from the stall’s name, replies going to the stall, under a key of its own', async () => {
    const email = new OrderReceivedEmail(orderReceived().value());

    await emails.orderReceived(orderReceived());

    expect(brevo.sent()).toEqual([{
      sender: { name: 'Chez Marie', email: 'commandes@marketmiam.fr' },
      replyTo: { email: 'contact@chezmarie.test' },
      to: [{ email: 'customer@example.test' }],
      subject: email.subject(),
      textContent: email.text(),
      htmlContent: email.html(),
      headers: { idempotencyKey: expect.stringMatching(UUID) },
      tags: ['order-received'],
    }]);
  });

  it('sends the order ended from the stall’s name under a key of its own, apart from the same order’s received email', async () => {
    const email = new OrderEndedEmail(orderEnded().value());
    await emails.orderReceived(orderReceived());

    await emails.orderEnded(orderEnded());

    expect(brevo.sent()).toEqual([expect.anything(), {
      sender: { name: 'Chez Marie', email: 'commandes@marketmiam.fr' },
      replyTo: { email: 'contact@chezmarie.test' },
      to: [{ email: 'customer@example.test' }],
      subject: email.subject(),
      textContent: email.text(),
      htmlContent: email.html(),
      headers: { idempotencyKey: expect.stringMatching(UUID) },
      tags: ['order-ended'],
    }]);
  });

  it('sends the order paid from the stall’s name under a key of its own, apart from the same order’s received email', async () => {
    const email = new OrderPaidEmail(orderPaid().value());
    await emails.orderReceived(orderReceived());

    await emails.orderPaid(orderPaid());

    expect(brevo.sent()).toEqual([expect.anything(), {
      sender: { name: 'Chez Marie', email: 'commandes@marketmiam.fr' },
      replyTo: { email: 'contact@chezmarie.test' },
      to: [{ email: 'customer@example.test' }],
      subject: email.subject(),
      textContent: email.text(),
      htmlContent: email.html(),
      headers: { idempotencyKey: expect.stringMatching(UUID) },
      tags: ['order-paid'],
    }]);
  });

  it.each([
    {
      kind: 'order-handed-over-without-code',
      send: (emails: BrevoCustomerEmails) => emails.orderHandedOverWithoutCode(new OrderHandedOverWithoutCode(orderEmail())),
      email: new OrderHandedOverWithoutCodeEmail(orderEmail().value()),
    },
    {
      kind: 'order-left-uncollected',
      send: (emails: BrevoCustomerEmails) => emails.orderLeftUncollected(new OrderLeftUncollected(orderEmail())),
      email: new OrderLeftUncollectedEmail(orderEmail().value()),
    },
    {
      kind: 'order-refunded',
      send: (emails: BrevoCustomerEmails) => emails.orderRefunded(orderRefunded()),
      email: new OrderRefundedEmail(orderRefunded().value()),
    },
    {
      kind: 'refund-made',
      send: (emails: BrevoCustomerEmails) => emails.refundMade(refundMade()),
      email: new RefundMadeEmail(refundMade().value()),
    },
    {
      kind: 'receipt-issued',
      send: (emails: BrevoCustomerEmails) => emails.receiptIssued(receiptIssued()),
      email: new ReceiptIssuedEmail(receiptIssued().value()),
    },
  ])('sends the $kind email from the stall’s name under a key of its own, apart from the same order’s received email', async ({ kind, send, email }) => {
    await emails.orderReceived(orderReceived());

    await send(emails);

    expect(brevo.sent()).toEqual([expect.anything(), {
      sender: { name: 'Chez Marie', email: 'commandes@marketmiam.fr' },
      replyTo: { email: 'contact@chezmarie.test' },
      to: [{ email: 'customer@example.test' }],
      subject: email.subject(),
      textContent: email.text(),
      htmlContent: email.html(),
      headers: { idempotencyKey: expect.stringMatching(UUID) },
      tags: [kind],
    }]);
  });

  it.each([
    { kind: 'order-refunded', send: (emails: BrevoCustomerEmails, refundId: string) => emails.orderRefunded(orderRefunded(refundId)) },
    { kind: 'refund-made', send: (emails: BrevoCustomerEmails, refundId: string) => emails.refundMade(refundMade(refundId)) },
  ])('sends each $kind email of one order under its refund’s own key', async ({ send }) => {
    await send(emails, 're_first');

    await send(emails, 're_second');

    expect(brevo.sent()).toHaveLength(2);
  });

  it('gives no reply address for a stall with none', async () => {
    await emails.orderReceived(orderReceived('order-id', new Stall('Chez Marie', 'Marché de Belleville', new Subdomain('chez-marie'))));

    expect(brevo.sent()[0]).not.toHaveProperty('replyTo');
  });

  it('takes an email Brevo already has under its key as sent', async () => {
    await emails.orderReceived(orderReceived());

    await expect(emails.orderReceived(orderReceived())).resolves.toBeUndefined();
    expect(brevo.sent()).toHaveLength(1);
  });

  it.each([500, 503, 429])('throws for the subscription to try again when Brevo answers %i', async (status) => {
    brevo.answerEveryCallWith(status);

    await expect(emails.orderReceived(orderReceived())).rejects.toThrow(CustomerEmailsUnreachableError);
  });

  it('throws for the subscription to try again when Brevo cannot be reached', async () => {
    await brevo.stop();

    await expect(emails.orderReceived(orderReceived())).rejects.toThrow(CustomerEmailsUnreachableError);
    await brevo.start();
  });

  it('records an email Brevo refuses on its trace, with Brevo’s answer, and goes on', async () => {
    brevo.runOutOfCredits();

    await expect(emails.orderReceived(orderReceived())).resolves.toBeUndefined();
    expect(exporter.getFinishedSpans().map(({ name, attributes }) => ({ name, attributes }))).toEqual([
      {
        name: 'email refused',
        attributes: {
          'order.id': 'order-id',
          'email.kind': 'order-received',
          'brevo.status': 400,
          'brevo.error.code': 'not_enough_credits',
          'brevo.error.message': expect.any(String),
          'exception.slug': 'email-refused',
        },
      },
    ]);
  });

  it('records no refusal for an email Brevo already has under its key', async () => {
    await emails.orderReceived(orderReceived());

    await emails.orderReceived(orderReceived());

    expect(exporter.getFinishedSpans()).toEqual([]);
  });
});
