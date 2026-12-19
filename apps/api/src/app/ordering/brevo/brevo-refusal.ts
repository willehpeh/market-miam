import { Attributes, trace } from '@opentelemetry/api';

type BrevoAnswer = { code?: string; message?: string };

const tracer = trace.getTracer('brevo');

export class BrevoRefusal {
  private constructor(
    private readonly status: number,
    private readonly answer: BrevoAnswer,
  ) {}

  static async readFrom(response: Response): Promise<BrevoRefusal> {
    return new BrevoRefusal(response.status, (await response.json()) as BrevoAnswer);
  }

  isOfAnEmailAlreadySent(): boolean {
    return this.answer.code === 'duplicate_parameter';
  }

  recordAs(name: string, slug: string, about: Attributes): void {
    tracer
      .startSpan(name, {
        attributes: {
          ...about,
          'brevo.status': this.status,
          'brevo.error.code': this.answer.code,
          'brevo.error.message': this.answer.message,
          'exception.slug': slug,
        },
      })
      .end();
  }
}
