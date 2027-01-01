import { describe, expect, it } from 'vitest';
import { OrderEndedReason } from '@market-miam/ordering';
import { OrderEndedEmail } from './order-ended-email';

const STATUS_PAGE = 'https://chez-marie.marketmiam.test/commande/belleville/2026-11-21/order-id';

const order = {
  orderId: 'order-id',
  to: 'customer@example.test',
  stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
  date: '2026-11-21',
  statusPage: STATUS_PAGE,
  privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
};

describe('The order ended email', () => {
  it.each<OrderEndedReason>(['closed', 'expired', 'cancelled', 'withdrawn', 'released', 'payment-refused', 'not-placed'])(
    'names the stall in its subject, and gives the status page in its text and HTML, for an order %s',
    (reason) => {
      const email = new OrderEndedEmail({ ...order, reason });

      expect(email.subject()).toContain('Chez Marie');
      for (const body of [email.text(), email.html()]) {
        expect(body).toContain(STATUS_PAGE);
      }
    },
  );

  it.each([
    ['dish', { name: 'Poulet rôti' }, ['Poulet rôti']],
    ['format', { name: 'Poulet rôti', variant: 'Demi' }, ['Poulet rôti', 'Demi']],
  ])('names the %s that ran out, in its text and HTML, for an order refused as sold out', (_, soldOut, named) => {
    const email = new OrderEndedEmail({ ...order, reason: 'sold-out', soldOut });

    for (const body of [email.text(), email.html()]) {
      named.forEach((name) => expect(body).toContain(name));
    }
  });
});
