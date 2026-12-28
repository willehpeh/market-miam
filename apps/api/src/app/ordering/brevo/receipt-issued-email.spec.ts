import { describe, expect, it } from 'vitest';
import { Receipt, ReceiptIssuedSnapshot } from '@market-miam/ordering';
import { ReceiptIssuedEmail } from './receipt-issued-email';

const issued = (overrides: Partial<ReceiptIssuedSnapshot> = {}): ReceiptIssuedSnapshot => ({
  orderId: 'order-id',
  to: 'customer@example.test',
  stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
  date: '2026-11-21',
  statusPage: 'https://chez-marie.marketmiam.test/commande/belleville/2026-11-21/order-id',
  privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
  seller: { legalName: 'Marie Dupont EI', address: '12 rue des Halles, 75001 Paris', siret: '12345678900012', vatNumber: 'FR12123456789' },
  receipt: new Receipt({
    number: 3,
    placedAt: '2026-11-21T11:42:00.000Z',
    lines: [
      { dishId: 'dish-a', name: 'Tajine', variant: 'Grand', quantity: 2, unitPrice: 1100, vatBasisPoints: 1000 },
      { dishId: 'dish-b', name: 'Limonade', quantity: 1, unitPrice: 300, vatBasisPoints: 550 },
    ],
  }),
  ...overrides,
});

const bodiesOf = (email: ReceiptIssuedEmail): string[] => [email.text(), email.html()];

describe('The receipt issued email', () => {
  it('names the stall and the order’s number in its subject', () => {
    const subject = new ReceiptIssuedEmail(issued()).subject();

    expect(subject).toContain('Chez Marie');
    expect(subject).toContain('3');
  });

  it('identifies its seller by legal name, address, SIRET and VAT number, in its text and HTML', () => {
    for (const body of bodiesOf(new ReceiptIssuedEmail(issued()))) {
      expect(body).toContain('Marie Dupont EI');
      expect(body).toContain('12 rue des Halles, 75001 Paris');
      expect(body).toContain('12345678900012');
      expect(body).toContain('FR12123456789');
    }
  });

  it('gives no VAT number for a seller with none', () => {
    const { vatNumber, ...seller } = issued().seller;

    for (const body of bodiesOf(new ReceiptIssuedEmail(issued({ seller })))) {
      expect(body).not.toContain(vatNumber);
    }
  });

  it('is identified by the order’s number with the market’s date, its year included, and names the market', () => {
    for (const body of bodiesOf(new ReceiptIssuedEmail(issued()))) {
      expect(body).toMatch(/n°\s?3\b/);
      expect(body).toContain('21 novembre 2026');
      expect(body).toContain('Marché de Belleville');
    }
  });

  it('lists each line with its quantity, variant and total, then the order’s total', () => {
    for (const body of bodiesOf(new ReceiptIssuedEmail(issued()))) {
      expect(body).toMatch(/2\s×\sTajine \(Grand\).*22,00/);
      expect(body).toMatch(/1\s×\sLimonade.*3,00/);
      expect(body).toContain('25,00');
    }
  });

  it('gives the VAT at each rate, with that rate’s total before tax', () => {
    for (const body of bodiesOf(new ReceiptIssuedEmail(issued()))) {
      expect(body).toMatch(/5,5\s%.*0,16.*2,84/);
      expect(body).toMatch(/10\s%.*2,00.*20,00/);
    }
  });

  it('carries the art. 293 B mention in place of the VAT for a seller who charges none', () => {
    const receipt = new Receipt({ number: 3, placedAt: '2026-11-21T11:42:00.000Z', lines: [{ dishId: 'dish-a', name: 'Tajine', quantity: 1, unitPrice: 1100 }] });

    for (const body of bodiesOf(new ReceiptIssuedEmail(issued({ receipt })))) {
      expect(body).toContain('293 B du CGI');
      expect(body).not.toMatch(/\d\s%/);
    }
  });

  it('links to the order’s page', () => {
    for (const body of bodiesOf(new ReceiptIssuedEmail(issued()))) {
      expect(body).toContain(issued().statusPage);
    }
  });
});
