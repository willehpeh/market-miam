type Post = { body: object; idempotencyKey: string; version?: string };

const GENERAL_RELEASE = '2026-10-28.endive';

export class StripeApi {
  constructor(
    private readonly baseUrl: string,
    private readonly secretKey: string,
    private readonly unreachable: () => Error,
    private readonly timeoutMs = 10_000,
  ) {}

  post(path: string, { body, idempotencyKey, version = GENERAL_RELEASE }: Post): Promise<Response> {
    return this.call(path, version, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': idempotencyKey },
      body: JSON.stringify(body),
    });
  }

  get(path: string): Promise<Response> {
    return this.call(path, GENERAL_RELEASE, {});
  }

  private async call(path: string, version: string, request: RequestInit): Promise<Response> {
    const response = await fetch(new URL(path, this.baseUrl), {
      ...request,
      headers: { ...request.headers, authorization: `Bearer ${this.secretKey}`, 'stripe-version': version },
      signal: AbortSignal.timeout(this.timeoutMs),
    }).catch(() => {
      throw this.unreachable();
    });
    if (response.status === 429 || response.status >= 500) {
      throw this.unreachable();
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Stripe refused our key: ${response.status}`);
    }
    return response;
  }
}
