export class StripeDashboard {
  constructor(
    private readonly baseUrl: string,
    private readonly secretKey: string,
    private readonly accountId: string,
  ) {}

  async captures(paymentId: string): Promise<void> {
    await this.post(`v1/payment_intents/${paymentId}/capture`, {});
  }

  async refunds(paymentId: string): Promise<void> {
    await this.post('v1/refunds', { payment_intent: paymentId });
  }

  async refundsPartOf(paymentId: string, amount: number): Promise<void> {
    await this.post('v1/refunds', { payment_intent: paymentId, amount: `${amount}` });
  }

  private async post(path: string, form: Record<string, string>): Promise<void> {
    const response = await fetch(new URL(path, this.baseUrl), {
      method: 'POST',
      headers: { authorization: `Bearer ${this.secretKey}`, 'stripe-version': '2026-10-28.endive', 'stripe-account': this.accountId, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form),
    });
    if (!response.ok) {
      throw new Error(`Stripe answered ${response.status} to ${path}: ${await response.text()}`);
    }
  }
}
