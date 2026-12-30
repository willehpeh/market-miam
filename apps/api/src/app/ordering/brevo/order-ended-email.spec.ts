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
  it.each<OrderEndedReason>(['refused', 'closed', 'expired', 'cancelled', 'withdrawn', 'released', 'not-placed'])(
    'names the stall in its subject, and gives the status page in its text and HTML, for an order %s',
    (reason) => {
      const email = new OrderEndedEmail({ ...order, reason });

      expect(email.subject()).toContain('Chez Marie');
      for (const body of [email.text(), email.html()]) {
        expect(body).toContain(STATUS_PAGE);
      }
    },
  );
});
