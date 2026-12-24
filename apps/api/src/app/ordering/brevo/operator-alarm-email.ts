import { Email } from '@market-miam/common';
import { Attributes } from '@opentelemetry/api';
import { EmailWords, OutgoingEmail } from './brevo-email';
import { IdempotencyKey } from './idempotency-key';

export class OperatorAlarmEmail implements OutgoingEmail {
  private readonly key: IdempotencyKey;

  constructor(
    private readonly kind: string,
    private readonly to: Email,
    private readonly words: EmailWords,
    ...keyedBy: string[]
  ) {
    this.key = IdempotencyKey.of(kind, ...keyedBy);
  }

  sentBy(sender: Email): object {
    return {
      sender: { name: 'Market Miam', email: sender.value() },
      to: [{ email: this.to.value() }],
      subject: this.words.subject(),
      textContent: this.words.text(),
      htmlContent: this.words.html(),
      headers: { idempotencyKey: this.key.value() },
      tags: [this.kind],
    };
  }

  about(): Attributes {
    return { 'email.kind': this.kind };
  }
}
