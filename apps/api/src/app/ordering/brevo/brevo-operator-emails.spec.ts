import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Email, Instant, Url } from '@market-miam/common';
import { InMemoryStalls, OperatorEmails, PaymentCapturedByHandAlarm, PaymentId, VendorMarketDay, WrongCodeAlarm } from '@market-miam/ordering';
import { FAKE_BREVO_KEY, FakeBrevo } from '../../testing/fake-brevo';
import { BrevoApi } from './brevo-api';
import { BrevoKey } from './brevo-key';
import { BrevoOperatorEmails } from './brevo-operator-emails';
import { BrevoOutbox } from './brevo-outbox';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const day = (date = '2026-11-21'): VendorMarketDay => VendorMarketDay.from({ vendorId: 'vendor-1', marketId: 'belleville', date });

const wrongCodes = (date?: string): WrongCodeAlarm => new WrongCodeAlarm(day(date), new Instant('2026-11-21T11:50:00.000Z'));

const capturedByHand = (paymentId = 'pi_test_1'): PaymentCapturedByHandAlarm =>
  new PaymentCapturedByHandAlarm(day(), new PaymentId(paymentId), new Instant('2026-11-21T11:46:00.000Z'));

describe('BrevoOperatorEmails on FakeBrevo', () => {
  let brevo: FakeBrevo;
  let emails: OperatorEmails;

  beforeEach(async () => {
    brevo = new FakeBrevo();
    const api = new BrevoApi(new Url(await brevo.start()), new BrevoKey(FAKE_BREVO_KEY));
    const stalls = new InMemoryStalls();
    stalls.open({ vendorId: 'vendor-1', marketId: 'belleville', name: 'Chez Marie', market: 'Marché de Belleville', subdomain: 'chez-marie' });
    emails = new BrevoOperatorEmails(new BrevoOutbox(api, new Email('commandes@marketmiam.fr')), stalls, new Email('operator@marketmiam.test'));
  });

  afterEach(async () => {
    await brevo.stop();
  });

  it('sends a wrong-code alarm to the operator, from Market Miam’s name, under a key of its own', async () => {
    await emails.wrongCodeAlarm(wrongCodes());

    expect(brevo.sent()).toEqual([
      expect.objectContaining({
        sender: { name: 'Market Miam', email: 'commandes@marketmiam.fr' },
        to: [{ email: 'operator@marketmiam.test' }],
        headers: { idempotencyKey: expect.stringMatching(UUID) },
        tags: ['wrong-code-alarm'],
      }),
    ]);
  });

  it('names in a wrong-code alarm the stall’s subdomain, its market and the market day', async () => {
    await emails.wrongCodeAlarm(wrongCodes());

    const [{ subject, textContent, htmlContent }] = brevo.sent();
    expect(subject).toContain('chez-marie');
    for (const body of [textContent, htmlContent]) {
      expect(body).toContain('chez-marie');
      expect(body).toContain('Marché de Belleville');
      expect(body).toContain('2026-11-21');
    }
  });

  it('names in a payment captured by hand the stall’s subdomain, its market, the market day and the payment', async () => {
    await emails.paymentCapturedByHand(capturedByHand());

    const [{ subject, textContent, htmlContent, tags }] = brevo.sent();
    expect(tags).toEqual(['payment-captured-by-hand']);
    expect(subject).toContain('chez-marie');
    for (const body of [textContent, htmlContent]) {
      expect(body).toContain('chez-marie');
      expect(body).toContain('Marché de Belleville');
      expect(body).toContain('2026-11-21');
      expect(body).toContain('pi_test_1');
    }
  });

  it('sends one market day’s wrong-code alarm once, and another day’s under its own key', async () => {
    await emails.wrongCodeAlarm(wrongCodes());

    await emails.wrongCodeAlarm(wrongCodes());
    await emails.wrongCodeAlarm(wrongCodes('2026-11-28'));

    expect(brevo.sent()).toHaveLength(2);
  });

  it('sends one payment’s capture by hand once, and another payment’s under its own key', async () => {
    await emails.paymentCapturedByHand(capturedByHand('pi_test_1'));

    await emails.paymentCapturedByHand(capturedByHand('pi_test_1'));
    await emails.paymentCapturedByHand(capturedByHand('pi_test_2'));

    expect(brevo.sent()).toHaveLength(2);
  });
});
