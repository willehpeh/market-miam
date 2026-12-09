export class StripeApi {
  constructor(
    private readonly baseUrl: string,
    private readonly secretKey: string,
  ) {}

  post(path: string, body: object, idempotencyKey: string): Promise<Response> {
    return fetch(new URL(path, this.baseUrl), {
      method: 'POST',
      headers: { authorization: `Bearer ${this.secretKey}`, 'content-type': 'application/json', 'idempotency-key': idempotencyKey },
      body: JSON.stringify(body),
    });
  }

  get(path: string): Promise<Response> {
    return fetch(new URL(path, this.baseUrl), { headers: { authorization: `Bearer ${this.secretKey}` } });
  }
}
