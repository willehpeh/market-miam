import { Attributes, trace } from '@opentelemetry/api';

type StripeAnswer = { error: { code?: string; message: string } };

const tracer = trace.getTracer('stripe');

export class StripeRefusal {
  private constructor(
    private readonly status: number,
    private readonly answer: StripeAnswer,
  ) {}

  static async readFrom(response: Response): Promise<StripeRefusal> {
    return new StripeRefusal(response.status, (await response.json()) as StripeAnswer);
  }

  hasCode(...codes: string[]): boolean {
    return codes.includes(this.answer.error.code ?? '');
  }

  as<Refusal>(refusal: (code?: string) => Refusal): Refusal {
    return refusal(this.answer.error.code);
  }

  recordAs(name: string, slug: string, about: Attributes): void {
    tracer
      .startSpan(name, {
        attributes: {
          ...about,
          'stripe.status': this.status,
          'stripe.error.code': this.answer.error.code,
          'stripe.error.message': this.answer.error.message,
          'exception.slug': slug,
        },
      })
      .end();
  }
}
