export class StripeApi {
  constructor(
    private readonly baseUrl: string,
    private readonly secretKey: string,
  ) {}

  post(path: string, body: object): Promise<Response> {
    return fetch(new URL(path, this.baseUrl), {
      method: 'POST',
      headers: { authorization: `Bearer ${this.secretKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  }
}
