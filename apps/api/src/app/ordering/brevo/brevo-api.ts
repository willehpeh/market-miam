import { Url } from '@market-miam/common';
import { ThirdPartyApi } from '../../third-party/third-party-api';
import { BrevoKey } from './brevo-key';
import { BrevoUnreachableError } from './brevo-unreachable.error';

export class BrevoApi {
  private readonly brevo: ThirdPartyApi;

  constructor(
    baseUrl: Url,
    private readonly key: BrevoKey,
    timeoutMs = 10_000,
  ) {
    this.brevo = new ThirdPartyApi(baseUrl, () => new BrevoUnreachableError(), timeoutMs);
  }

  send(email: object): Promise<Response> {
    return this.brevo.call('v3/smtp/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...this.key.header() },
      body: JSON.stringify(email),
    });
  }
}
