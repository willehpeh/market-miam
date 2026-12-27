import { Attributes, trace } from '@opentelemetry/api';
import { EmailRefusedByBrevoError } from './email-refused-by-brevo.error';
import { KeyRefusedByBrevoError } from './key-refused-by-brevo.error';
import { OutOfCreditsAtBrevoError } from './out-of-credits-at-brevo.error';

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
    if (response.status === 401 || response.status === 403) {
      throw new KeyRefusedByBrevoError(response.status);
    }
    const error = (await response.json()) as BrevoError;
    if (error.code === 'not_enough_credits') {
      throw new OutOfCreditsAtBrevoError();
    }
    if (error.code !== 'duplicate_parameter') {
      throw new EmailRefusedByBrevoError(response.status, error.code);
    }
    return SENT;
  }
}
