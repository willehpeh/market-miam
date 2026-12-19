import { Email } from '@market-miam/common';
import { StallSnapshot } from '@market-miam/ordering';
import { Attributes } from '@opentelemetry/api';
import { IdempotencyKey } from './idempotency-key';

type Addressed = { orderId: string; to: string; stall: StallSnapshot };

export interface CustomerEmailWords {
  subject(): string;
  text(): string;
  html(): string;
}

export class BrevoEmail {
  constructor(
    private readonly kind: string,
    private readonly addressed: Addressed,
    private readonly words: CustomerEmailWords,
    private readonly key = IdempotencyKey.of(addressed.orderId, kind),
  ) {}

  sentBy(sender: Email): object {
    const { orderId, to, stall } = this.addressed;
    return {
      sender: { name: stall.name, email: sender.value() },
      ...(stall.replyTo && { replyTo: { email: stall.replyTo } }),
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
