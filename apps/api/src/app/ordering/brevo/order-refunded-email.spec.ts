import { describe, expect, it } from 'vitest';
import { RefundEmailSnapshot } from '@market-miam/ordering';
import { OrderRefundedEmail } from './order-refunded-email';

const STATUS_PAGE = 'https://chez-marie.marketmiam.test/commande/belleville/2026-11-21/order-id';

const refunded = (): RefundEmailSnapshot => ({
  orderId: 'order-id',
  to: 'customer@example.test',
  stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
  date: '2026-11-21',
  statusPage: STATUS_PAGE,
  privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
  refundId: 're_full',
  amount: 1250,
});

describe('The order refunded email', () => {
  it('names the stall in its subject, and gives the amount in euros and the status page in its text and HTML', () => {
    const email = new OrderRefundedEmail(refunded());

    expect(email.subject()).toContain('Chez Marie');
    for (const body of [email.text(), email.html()]) {
      expect(body).toContain('12,50');
      expect(body).toContain(STATUS_PAGE);
    }
  });
});
