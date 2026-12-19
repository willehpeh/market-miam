import { Url } from '@market-miam/common';
import { BrevoKey } from './brevo-key';

export class BrevoApi {
  constructor(
    private readonly baseUrl: Url,
    private readonly key: BrevoKey,
    private readonly timeoutMs = 10_000,
  ) {}

  async send(email: object): Promise<void> {
    await fetch(new URL('v3/smtp/email', this.baseUrl.value()), {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...this.key.header() },
      body: JSON.stringify(email),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
  }
}
