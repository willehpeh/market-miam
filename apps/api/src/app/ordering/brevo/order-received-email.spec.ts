import { describe, expect, it } from 'vitest';
import { OrderReceivedSnapshot } from '@market-miam/ordering';
import { OrderReceivedEmail } from './order-received-email';

const STATUS_PAGE = 'https://chez-marie.marketmiam.test/commande/belleville/2026-11-21/order-id';

const received = (overrides: Partial<OrderReceivedSnapshot> = {}): OrderReceivedSnapshot => ({
  orderId: 'order-id',
  to: 'customer@example.test',
  stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
  date: '2026-11-21',
  answerBy: '2026-11-21T11:52:00.000Z',
  statusPage: STATUS_PAGE,
  privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
  ...overrides,
});

describe('The order received email', () => {
  it('names the stall in its subject, and gives the status page and the time to accept by, Paris time, in its text and HTML', () => {
    const email = new OrderReceivedEmail(received());

    expect(email.subject()).toContain('Chez Marie');
    for (const body of [email.text(), email.html()]) {
      expect(body).toContain(STATUS_PAGE);
      expect(body).toContain('12 h 52');
    }
  });

  it('escapes the vendor’s own words in its HTML', () => {
    const email = new OrderReceivedEmail(received({ stall: { name: 'Chez <b>Marie</b>', market: 'Marché "Belleville" & co' } }));

    expect(email.html()).not.toMatch(/<b>|"Belleville"| & co/);
  });
});
