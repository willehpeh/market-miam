import { describe, expect, it } from 'vitest';
import { RefundMadeSnapshot } from '@market-miam/ordering';

class RefundMadeEmail {
  constructor(private readonly made: RefundMadeSnapshot) {}

  subject(): string {
    return '';
  }

  text(): string {
    return '';
  }

  html(): string {
    return '';
  }
}

const STATUS_PAGE = 'https://chez-marie.marketmiam.test/commande/belleville/2026-11-21/order-id';

const made = (): RefundMadeSnapshot => ({
  orderId: 'order-id',
  to: 'customer@example.test',
  stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
  date: '2026-11-21',
  statusPage: STATUS_PAGE,
  refundId: 're_part',
  amount: 450,
});

describe('The refund made email', () => {
  it('names the stall and the amount in euros in its subject, and gives the amount and the status page in its text and HTML', () => {
    const email = new RefundMadeEmail(made());

    expect(email.subject()).toContain('Chez Marie');
    expect(email.subject()).toContain('4,50');
    for (const body of [email.text(), email.html()]) {
      expect(body).toContain('4,50');
      expect(body).toContain(STATUS_PAGE);
    }
  });
});
