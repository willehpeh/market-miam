import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Email, Instant, Url } from '@market-miam/common';
import { CustomerEmailsUnreachableError, OrderId, OrderReceived, Stall, Subdomain, VendorMarketDay } from '@market-miam/ordering';
import { FAKE_BREVO_KEY, FakeBrevo } from '../../testing/fake-brevo';
import { BrevoApi } from './brevo-api';
import { BrevoCustomerEmails } from './brevo-customer-emails';
import { BrevoKey } from './brevo-key';
import { OrderReceivedEmail } from './order-received-email';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const CHEZ_MARIE = new Stall('Chez Marie', 'Marché de Belleville', new Subdomain('chez-marie'), new Email('contact@chezmarie.test'));

const orderReceived = (orderId = 'order-id', stall = CHEZ_MARIE): OrderReceived =>
  new OrderReceived(
    new OrderId(orderId),
    new Email('customer@example.test'),
    stall,
    VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'belleville', date: '2026-11-21' }),
    new Instant('2026-11-21T11:52:00.000Z'),
    new Url(`https://chez-marie.marketmiam.test/commande/belleville/2026-11-21/${orderId}`),
  );

describe('BrevoCustomerEmails on FakeBrevo', () => {
  let brevo: FakeBrevo;
  let emails: BrevoCustomerEmails;

  beforeEach(async () => {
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
});
