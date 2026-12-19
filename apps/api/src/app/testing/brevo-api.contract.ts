import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BrevoApi } from '../ordering/brevo/brevo-api';

export interface BrevoUnderTest {
  api: BrevoApi;
  headers: Record<string, string>;
}

const anEmail = (headers: Record<string, string>, idempotencyKey: string) => ({
  sender: { name: 'Contract', email: 'commandes@marketmiam.fr' },
  to: [{ email: 'customer@example.com' }],
  subject: 'Contract',
  textContent: 'Contract',
  htmlContent: '<p>Contract</p>',
  headers: { ...headers, idempotencyKey },
  tags: ['purpose:customer-emails-contract'],
});

export function brevoApiContract(name: string, create: () => BrevoUnderTest): void {
  describe(`Brevo's send: ${name}`, () => {
    it('answers a send with its message ID', async () => {
      const { api, headers } = create();

      const response = await api.send(anEmail(headers, randomUUID()));

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ messageId: expect.any(String) });
    });

    it('refuses a second send under the same key as a duplicate', async () => {
      const { api, headers } = create();
      const key = randomUUID();
      await api.send(anEmail(headers, key));

      const response = await api.send(anEmail(headers, key));

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: 'duplicate_parameter' });
    });
  });
}
