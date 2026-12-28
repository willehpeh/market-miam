import { OrderEndedSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph, PrivacyFootnote } from './email-page';

const HOLD_FREED = "Votre carte n'est pas débitée : la somme réservée est libérée.";

export class OrderEndedEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly ended: OrderEndedSnapshot) {
    this.page = new EmailPage(this.title(), [new Paragraph(this.endedLine()), new Paragraph(HOLD_FREED)], ended.reason === 'released' ? 'Voir ma commande' : 'Voir ma demande', ended.statusPage, [new PrivacyFootnote(ended.privacyPolicy)]);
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
        return 'Demande refusée';
      case 'expired':
        return 'Demande sans réponse';
      case 'not-placed':
        return 'Demande non envoyée';
      case 'closed':
      case 'cancelled':
      case 'withdrawn':
        return 'Demande annulée';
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
        return `${stall.name} ne peut pas accepter votre demande pour ${day}.`;
      case 'closed':
        return `${stall.name} a fermé son stand avant d'accepter votre demande pour ${day}.`;
      case 'expired':
        return `${stall.name} n'a pas répondu à temps à votre demande pour ${day}.`;
      case 'cancelled':
        return `Vous avez annulé votre demande pour ${day}.`;
      case 'withdrawn':
        return `${stall.name} ne peut plus prendre de paiement en ligne : votre demande pour ${day} est annulée.`;
      case 'released':
        return `Votre banque a levé la réservation de votre carte : votre commande pour ${day} est annulée.`;
      case 'not-placed':
        return `${stall.name} n'a pas pu prendre votre demande pour ${day}. Sa page vous dit pourquoi.`;
      default:
        return reason satisfies never;
    }
  }
}
