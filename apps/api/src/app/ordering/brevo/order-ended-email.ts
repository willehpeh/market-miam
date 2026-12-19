import { Email } from '@market-miam/common';
import { OrderEndedSnapshot } from '@market-miam/ordering';
import { IdempotencyKey } from './idempotency-key';
import { SafeHtml } from './safe-html';

const KIND = 'order-ended';

const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export class OrderEndedEmail {
  constructor(private readonly ended: OrderEndedSnapshot) {}

  sentBy(sender: Email): object {
    const { orderId, to, stall } = this.ended;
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
    return `${this.title()} · ${this.ended.stall.name}`;
  }

  text(): string {
    return [this.endedLine(), this.holdLine(), '', `Voir ma commande : ${this.ended.statusPage}`].join('\n');
  }

  html(): string {
    return SafeHtml.of`<!DOCTYPE html>
<html lang="fr">
<body style="margin:0;padding:0;background:#f8f4ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f4ee;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:Helvetica,Arial,sans-serif;color:#2b2622;">
<tr><td style="font-size:24px;font-weight:bold;padding-bottom:16px;">${this.title()}</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:12px;">${this.endedLine()}</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:24px;">${this.holdLine()}</td></tr>
<tr><td><a href="${this.ended.statusPage}" style="display:inline-block;background:#c0562f;color:#ffffff;text-decoration:none;font-size:17px;font-weight:bold;padding:14px 24px;border-radius:999px;">Voir ma commande</a></td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:#6b625b;padding-top:24px;">Ou ouvrez ce lien : ${this.ended.statusPage}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  }

  private title(): string {
    switch (this.ended.reason) {
      case 'refused':
        return 'Commande refusée';
      case 'expired':
        return 'Commande sans réponse';
      case 'not-placed':
        return 'Commande non prise';
      case 'closed':
      case 'cancelled':
      case 'withdrawn':
      case 'released':
        return 'Commande annulée';
      default:
        return this.ended.reason satisfies never;
    }
  }

  private endedLine(): string {
    const { stall, date, reason } = this.ended;
    const day = `${DAY.format(new Date(`${date}T12:00:00Z`))} (${stall.market})`;
    switch (reason) {
      case 'refused':
        return `${stall.name} ne peut pas prendre votre commande pour ${day}.`;
      case 'closed':
        return `${stall.name} a fermé son stand avant d'accepter votre commande pour ${day}.`;
      case 'expired':
        return `${stall.name} n'a pas répondu à temps à votre commande pour ${day}.`;
      case 'cancelled':
        return `Vous avez annulé votre commande pour ${day}.`;
      case 'withdrawn':
        return `${stall.name} ne peut plus prendre de paiement en ligne : votre commande pour ${day} est annulée.`;
      case 'released':
        return `Votre banque a levé la réservation de votre carte : votre commande pour ${day} est annulée.`;
      case 'not-placed':
        return `${stall.name} n'a pas pu prendre votre commande pour ${day} : la carte a changé pendant votre paiement.`;
      default:
        return reason satisfies never;
    }
  }

  private holdLine(): string {
    return "Votre carte n'est pas débitée : la somme réservée est libérée.";
  }
}
