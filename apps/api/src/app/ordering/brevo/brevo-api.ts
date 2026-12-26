import { Url } from '@market-miam/common';
import { CustomerEmailsUnreachableError } from '@market-miam/ordering';
import { BrevoKey } from './brevo-key';
import { KeyRefusedByBrevoError } from './key-refused-by-brevo.error';

export class BrevoApi {
  constructor(
    private readonly baseUrl: Url,
    private readonly key: BrevoKey,
    private readonly timeoutMs = 10_000,
  ) {}

  async send(email: object): Promise<Response> {
    const response = await fetch(new URL('v3/smtp/email', this.baseUrl.value()), {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...this.key.header() },
      body: JSON.stringify(email),
      signal: AbortSignal.timeout(this.timeoutMs),
    }).catch(() => {
      throw new CustomerEmailsUnreachableError();
    });
    if (response.status === 429 || response.status >= 500) {
      throw new CustomerEmailsUnreachableError();
    }
    if (response.status === 401 || response.status === 403) {
      throw new KeyRefusedByBrevoError(response.status);
    }
    return response;
  }
}
