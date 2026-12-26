import { Url } from '@market-miam/common';
import { PaymentAccountId } from '@market-miam/ordering';
import { OutsideService } from '../../outside-services/outside-service';
import { KeyRefusedByStripeError } from './key-refused-by-stripe.error';
import { SecretKey } from './secret-key';
import { StripeForm } from './stripe-form';
import { StripeRefusal } from './stripe-refusal';

type Post = { body: object; idempotencyKey: string; version?: string };
type FormPost = { form: StripeForm; idempotencyKey: string; account: string };

const GENERAL_RELEASE = '2026-10-28.endive';
const NO_ACCESS_TO_ACCOUNT = 'account_invalid';
const NO_ACCESS_TO_READ_ACCOUNT = 'forbidden';

export class StripeApi {
  private readonly stripe: OutsideService;

  constructor(
    baseUrl: Url,
    private readonly secretKey: SecretKey,
    unreachable: () => Error,
    timeoutMs = 10_000,
  ) {
    this.stripe = new OutsideService(baseUrl, unreachable, timeoutMs);
  }

  post(path: string, { body, idempotencyKey, version = GENERAL_RELEASE }: Post): Promise<Response> {
    return this.call(path, version, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': idempotencyKey },
      body: JSON.stringify(body),
    });
  }

  postForm(path: string, { form, idempotencyKey, account }: FormPost): Promise<Response> {
    return this.call(path, GENERAL_RELEASE, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'idempotency-key': idempotencyKey, 'stripe-account': account },
      body: form.encoded(),
    });
  }

  get(path: string, context?: string): Promise<Response> {
    return this.call(path, GENERAL_RELEASE, context === undefined ? {} : { headers: { 'stripe-context': context } });
  }

  getAccount(accountId: PaymentAccountId): Promise<Response> {
    const path = `v2/core/accounts/${accountId.value()}?include=configuration.merchant&include=requirements`;
    return this.call(path, GENERAL_RELEASE, {}, NO_ACCESS_TO_READ_ACCOUNT);
  }

  private async call(path: string, version: string, request: RequestInit, noAccess = NO_ACCESS_TO_ACCOUNT): Promise<Response> {
    const response = await this.stripe.call(path, {
      ...request,
      headers: { ...request.headers, authorization: this.secretKey.authorization(), 'stripe-version': version },
    });
    if (await this.isKeyRefusal(response, noAccess)) {
      throw new KeyRefusedByStripeError(response.status);
    }
    return response;
  }

  private async isKeyRefusal(response: Response, noAccess: string): Promise<boolean> {
    return response.status === 401 || (response.status === 403 && !(await StripeRefusal.readFrom(response.clone())).hasCode(noAccess));
  }
}
