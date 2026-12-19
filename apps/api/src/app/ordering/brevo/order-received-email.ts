import { Email, Instant } from '@market-miam/common';
import { OrderReceivedSnapshot } from '@market-miam/ordering';
import { IdempotencyKey } from './idempotency-key';
import { SafeHtml } from './safe-html';

const KIND = 'order-received';

const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export class OrderReceivedEmail {
  constructor(private readonly received: OrderReceivedSnapshot) {}

  sentBy(sender: Email): object {
    const { orderId, to, stall } = this.received;
    return {
      sender: { name: stall.name, email: sender.value() },
      ...(stall.replyTo && { replyTo: { email: stall.replyTo } }),
      to: [{ email: to }],
      subject: this.subject(),
      textContent: this.text(),
      htmlContent: this.html(),
      headers: { idempotencyKey: IdempotencyKey.of(orderId, KIND).value() },
      tags: [KIND],
    };
  }

  subject(): string {
    return `Commande reçue · ${this.received.stall.name}`;
  }

  text(): string {
    return [this.receivedLine(), this.holdLine(), '', `Suivre ma commande : ${this.received.statusPage}`].join('\n');
  }

  html(): string {
    return SafeHtml.of`<!DOCTYPE html>
<html lang="fr">
<body style="margin:0;padding:0;background:#f8f4ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f4ee;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:Helvetica,Arial,sans-serif;color:#2b2622;">
<tr><td style="font-size:24px;font-weight:bold;padding-bottom:16px;">Commande reçue</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:12px;">${this.receivedLine()}</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:24px;">${this.holdLine()}</td></tr>
<tr><td><a href="${this.received.statusPage}" style="display:inline-block;background:#c0562f;color:#ffffff;text-decoration:none;font-size:17px;font-weight:bold;padding:14px 24px;border-radius:999px;">Suivre ma commande</a></td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:#6b625b;padding-top:24px;">Ou ouvrez ce lien : ${this.received.statusPage}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  }

  private receivedLine(): string {
    const { stall, date } = this.received;
    return `${stall.name} a bien reçu votre commande pour ${DAY.format(new Date(`${date}T12:00:00Z`))} (${stall.market}).`;
  }

  private holdLine(): string {
    const time = new Instant(this.received.answerBy).inParis().time().value().replace(':', ' h ');
    return `${this.received.stall.name} a jusqu'à ${time} pour l'accepter. D'ici là, votre carte est seulement réservée : elle n'est débitée que si la commande est acceptée.`;
  }
}
