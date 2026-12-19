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
    const { to, stall } = this.addressed;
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
