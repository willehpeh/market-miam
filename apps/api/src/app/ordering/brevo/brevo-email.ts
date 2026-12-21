import { Email } from '@market-miam/common';
import { Attributes } from '@opentelemetry/api';
import { IdempotencyKey } from './idempotency-key';

export type EmailSender = { name: string; replyTo?: string };

type Addressed = { orderId: string; to: string; from: EmailSender };

export interface CustomerEmailWords {
  subject(): string;
  text(): string;
  html(): string;
}

export class BrevoEmail {
  private readonly key: IdempotencyKey;

  constructor(
    private readonly kind: string,
    private readonly addressed: Addressed,
    private readonly words: CustomerEmailWords,
    ...alsoKeyedBy: string[]
  ) {
    this.key = IdempotencyKey.of(addressed.orderId, kind, ...alsoKeyedBy);
  }

  sentBy(sender: Email): object {
    const { to, from } = this.addressed;
    return {
      sender: { name: from.name, email: sender.value() },
      ...(from.replyTo && { replyTo: { email: from.replyTo } }),
      to: [{ email: to }],
      subject: this.words.subject(),
      textContent: this.words.text(),
      htmlContent: this.words.html(),
      headers: { idempotencyKey: this.key.value() },
      tags: [this.kind],
    };
  }

  about(): Attributes {
    return { 'order.id': this.addressed.orderId, 'email.kind': this.kind };
  }
}
