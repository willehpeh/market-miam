import { OrderPaidSnapshot } from '@market-miam/ordering';
import { CustomerEmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { SafeHtml } from './safe-html';

export class OrderPaidEmail implements CustomerEmailWords {
  constructor(private readonly paid: OrderPaidSnapshot) {}

  subject(): string {
    return `Commande acceptée · ${this.paid.stall.name}`;
  }

  text(): string {
    return [this.acceptedLine(), `Votre code de retrait : ${this.code()}`, this.showLine(), '', `Voir ma commande : ${this.paid.statusPage}`].join('\n');
  }

  html(): string {
    return SafeHtml.of`<!DOCTYPE html>
<html lang="fr">
<body style="margin:0;padding:0;background:#f8f4ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f4ee;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:Helvetica,Arial,sans-serif;color:#2b2622;">
<tr><td style="font-size:24px;font-weight:bold;padding-bottom:16px;">Commande acceptée</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:12px;">${this.acceptedLine()}</td></tr>
<tr><td style="font-size:14px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#6b625b;padding-bottom:8px;">Votre code de retrait</td></tr>
<tr><td style="font-size:40px;font-weight:bold;letter-spacing:6px;text-align:center;border:2px solid #2b2622;border-radius:16px;background:#ffffff;padding:16px;">${this.code()}</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding:12px 0 24px;">${this.showLine()}</td></tr>
<tr><td><a href="${this.paid.statusPage}" style="display:inline-block;background:#c0562f;color:#ffffff;text-decoration:none;font-size:17px;font-weight:bold;padding:14px 24px;border-radius:999px;">Voir ma commande</a></td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:#6b625b;padding-top:24px;">Ou ouvrez ce lien : ${this.paid.statusPage}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  }

  private acceptedLine(): string {
    const { stall, date } = this.paid;
    return `${stall.name} a accepté votre commande pour ${new DayAtMarket(date, stall.market).value()}. Votre carte est débitée.`;
  }

  private showLine(): string {
    return `Montrez ce code au stand de ${this.paid.stall.name} pour retirer votre commande.`;
  }

  private code(): string {
    return this.paid.code.replace(/(\d{2})(?=\d)/g, '$1 ');
  }
}
