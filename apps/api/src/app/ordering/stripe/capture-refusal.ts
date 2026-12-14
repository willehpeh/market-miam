import { trace } from '@opentelemetry/api';
import { PaymentAccountId, PaymentId } from '@market-miam/ordering';

type StripeRefusal = { error: { code: string; message: string } };

const tracer = trace.getTracer('stripe-payments');

export class CaptureRefusal {
  private constructor(
    private readonly accountId: PaymentAccountId,
    private readonly paymentId: PaymentId,
    private readonly status: number,
    private readonly refusal: StripeRefusal,
  ) {}

  static async readFrom(response: Response, accountId: PaymentAccountId, paymentId: PaymentId): Promise<CaptureRefusal> {
    return new CaptureRefusal(accountId, paymentId, response.status, (await response.json()) as StripeRefusal);
  }

  recordOnTrace(): void {
    tracer
      .startSpan('capture refused', {
        attributes: {
          'payment.id': this.paymentId.value(),
          'payment.account_id': this.accountId.value(),
          'stripe.status': this.status,
          'stripe.error.code': this.refusal.error.code,
          'stripe.error.message': this.refusal.error.message,
          'exception.slug': 'capture-refused',
        },
      })
      .end();
  }
}
