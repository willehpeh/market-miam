import { describe, expect, it } from 'vitest';
import { OrderToAnswerSnapshot } from '@market-miam/ordering';
import { OrderToAnswerEmail } from './order-to-answer-email';

const LIVE_SCREEN = 'https://vendor.marketmiam.test/dashboard/market/belleville/2026-11-21';

const toAnswer = (): OrderToAnswerSnapshot => ({
  vendorId: 'vendor-1',
  orderId: 'order-id',
  number: 3,
  total: 2200,
  answerBy: '2026-11-21T11:52:00.000Z',
  liveScreen: LIVE_SCREEN,
});

describe('The order to answer email', () => {
  it('gives the order’s number in its subject', () => {
    expect(new OrderToAnswerEmail(toAnswer()).subject()).toMatch(/n°\s?3\b/);
  });

  it('gives the order’s number, its total, the time to answer by in Paris, and the live screen, in its text and HTML', () => {
    const email = new OrderToAnswerEmail(toAnswer());

    for (const body of [email.text(), email.html()]) {
      expect(body).toMatch(/n°\s?3\b/);
      expect(body).toContain('22,00');
      expect(body).toContain('12 h 52');
      expect(body).toContain(LIVE_SCREEN);
    }
  });
});
