import { Url } from '@market-miam/common';
import { OutsideService } from '../../outside-services/outside-service';
import { BrevoKey } from './brevo-key';
import { BrevoUnreachableError } from './brevo-unreachable.error';

export class BrevoApi {
  private readonly brevo: OutsideService;

  constructor(
    baseUrl: Url,
    private readonly key: BrevoKey,
    timeoutMs = 10_000,
  ) {
    this.brevo = new OutsideService(baseUrl, () => new BrevoUnreachableError(), timeoutMs);
  }

  send(email: object): Promise<Response> {
    return this.brevo.call('v3/smtp/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...this.key.header() },
      body: JSON.stringify(email),
    });
  }
}
