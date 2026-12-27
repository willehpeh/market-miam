import { EmailRefusedByBrevoError } from './email-refused-by-brevo.error';
import { KeyRefusedByBrevoError } from './key-refused-by-brevo.error';
import { OutOfCreditsAtBrevoError } from './out-of-credits-at-brevo.error';

type BrevoError = { code?: string };

const NOT_JSON = (): BrevoError => ({});

export class BrevoRefusal {
  private constructor(
    private readonly status: number,
    private readonly error: BrevoError,
  ) {}

  static async readFrom(response: Response): Promise<BrevoRefusal> {
    return new BrevoRefusal(response.status, (await response.json().catch(NOT_JSON)) as BrevoError);
  }

  isOfAnEmailAlreadySent(): boolean {
    return this.error.code === 'duplicate_parameter';
  }

  asError(): Error {
    if (this.status === 401 || this.status === 403) {
      return new KeyRefusedByBrevoError(this.status);
    }
    if (this.error.code === 'not_enough_credits') {
      return new OutOfCreditsAtBrevoError();
    }
    return new EmailRefusedByBrevoError(this.status, this.error.code);
  }
}
