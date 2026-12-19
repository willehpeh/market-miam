import { createHash } from 'node:crypto';
import { Email } from '@market-miam/common';
import { CustomerEmails, OrderReceived } from '@market-miam/ordering';
import { BrevoApi } from './brevo-api';
import { BrevoRefusal } from './brevo-refusal';
import { OrderReceivedEmail } from './order-received-email';

function idempotencyKeyFor(orderId: string, kind: string): string {
  const hash = createHash('sha1').update(`${orderId}/${kind}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export class BrevoCustomerEmails implements CustomerEmails {
  constructor(
    private readonly api: BrevoApi,
    private readonly sender: Email,
  ) {}

  async orderReceived(received: OrderReceived): Promise<void> {
    const { orderId, to, stall } = received.value();
    const email = new OrderReceivedEmail(received.value());
    const response = await this.api.send({
      sender: { name: stall.name, email: this.sender.value() },
      ...(stall.replyTo && { replyTo: { email: stall.replyTo } }),
      to: [{ email: to }],
      subject: email.subject(),
      textContent: email.text(),
      htmlContent: email.html(),
      headers: { idempotencyKey: idempotencyKeyFor(orderId, 'order-received') },
      tags: ['order-received'],
    });
    if (!response.ok) {
      const refusal = await BrevoRefusal.readFrom(response);
      if (!refusal.isOfAnEmailAlreadySent()) {
        refusal.recordAs('email refused', 'email-refused', { 'order.id': orderId, 'email.kind': 'order-received' });
      }
    }
  }
}
