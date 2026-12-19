import { Attributes, trace } from '@opentelemetry/api';

type BrevoError = { code?: string; message?: string };

const tracer = trace.getTracer('brevo');

export interface BrevoAnswer {
  recordIfRefused(about: Attributes): void;
}

const SENT: BrevoAnswer = { recordIfRefused: () => undefined };

class Refused implements BrevoAnswer {
  constructor(
    private readonly status: number,
    private readonly error: BrevoError,
  ) {}

  recordIfRefused(about: Attributes): void {
    tracer
      .startSpan('email refused', {
        attributes: {
          ...about,
          'brevo.status': this.status,
          'brevo.error.code': this.error.code,
          'brevo.error.message': this.error.message,
          'exception.slug': 'email-refused',
        },
      })
      .end();
  }
}

export class BrevoAnswers {
  static async readFrom(response: Response): Promise<BrevoAnswer> {
    if (response.ok) {
      return SENT;
    }
    const error = (await response.json()) as BrevoError;
    return error.code === 'duplicate_parameter' ? SENT : new Refused(response.status, error);
  }
}
