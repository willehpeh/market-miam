import { OrderEndedSnapshot } from '@market-miam/ordering';
import { CustomerEmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph } from './email-page';

const HOLD_FREED = "Votre carte n'est pas débitée : la somme réservée est libérée.";

export class OrderEndedEmail implements CustomerEmailWords {
  private readonly page: EmailPage;

  constructor(private readonly ended: OrderEndedSnapshot) {
    this.page = new EmailPage(this.title(), [new Paragraph(this.endedLine()), new Paragraph(HOLD_FREED)], 'Voir ma commande', ended.statusPage);
  }

  subject(): string {
    return `${this.title()} · ${this.ended.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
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
    const day = new DayAtMarket(date, stall.market).value();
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
        return `${stall.name} n'a pas pu prendre votre commande pour ${day}. Votre page de commande vous dit pourquoi.`;
      default:
        return reason satisfies never;
    }
  }
}
