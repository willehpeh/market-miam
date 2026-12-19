import { describe, expect, it } from 'vitest';
import { OrderEmailSnapshot } from '@market-miam/ordering';

class OrderLeftUncollectedEmail {
  constructor(private readonly leftUncollected: OrderEmailSnapshot) {}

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

const leftUncollected = (): OrderEmailSnapshot => ({
  orderId: 'order-id',
  to: 'customer@example.test',
  stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
  date: '2026-11-21',
  statusPage: STATUS_PAGE,
});

describe('The order left uncollected email', () => {
  it('names the stall in its subject, and gives the status page in its text and HTML', () => {
    const email = new OrderLeftUncollectedEmail(leftUncollected());

    expect(email.subject()).toContain('Chez Marie');
    for (const body of [email.text(), email.html()]) {
      expect(body).toContain(STATUS_PAGE);
    }
  });
});
