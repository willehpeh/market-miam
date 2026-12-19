import { describe, expect, it } from 'vitest';
import { OrderPaidSnapshot } from '@market-miam/ordering';

class OrderPaidEmail {
  constructor(private readonly paid: OrderPaidSnapshot) {}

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

const paid = (): OrderPaidSnapshot => ({
  orderId: 'order-id',
  to: 'customer@example.test',
  stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
  date: '2026-11-21',
  code: '654321',
  statusPage: STATUS_PAGE,
});

describe('The order paid email', () => {
  it('names the stall in its subject, and gives the code in pairs and the status page in its text and HTML', () => {
    const email = new OrderPaidEmail(paid());

    expect(email.subject()).toContain('Chez Marie');
    for (const body of [email.text(), email.html()]) {
      expect(body).toContain('65 43 21');
      expect(body).toContain(STATUS_PAGE);
    }
  });
});
