import { OrderEndedSnapshot, RanOut } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph, PrivacyFootnote } from './email-page';

const HOLD_FREED = "Votre carte n'est pas débitée : la somme réservée est libérée.";

export class OrderEndedEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly ended: OrderEndedSnapshot) {
    this.page = new EmailPage(this.title(), [new Paragraph(this.endedLine()), new Paragraph(HOLD_FREED)], 'Voir ma commande', ended.statusPage, [new PrivacyFootnote(ended.privacyPolicy)]);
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
    const { reason } = this.ended;
    switch (reason) {
      case 'sold-out':
        return 'Commande refusée';
      case 'expired':
        return 'Commande sans réponse';
      case 'not-placed':
        return 'Commande non envoyée';
      case 'closed':
      case 'cancelled':
      case 'withdrawn':
        return 'Commande annulée';
      case 'released':
        return 'Commande annulée';
      case 'payment-refused':
        return 'Paiement refusé';
      default:
        return reason satisfies never;
    }
  }

  private endedLine(): string {
    const ended = this.ended;
    const { stall, date } = ended;
    const day = new DayAtMarket(date, stall.market).value();
    switch (ended.reason) {
      case 'sold-out':
        return `${stall.name} n'a plus de « ${this.named(ended.soldOut)} » : votre commande pour ${day} est refusée.`;
      case 'closed':
        return `${stall.name} a fermé son stand avant d'accepter votre commande pour ${day}.`;
      case 'expired':
        return `${stall.name} n'a pas pu répondre à temps à votre commande pour ${day}.`;
      case 'cancelled':
        return `Vous avez annulé votre commande pour ${day}.`;
      case 'withdrawn':
        return `${stall.name} ne peut plus prendre de paiement en ligne : votre commande pour ${day} est annulée.`;
      case 'released':
        return `Votre banque a annulé la réservation du paiement : votre commande pour ${day} est annulée.`;
      case 'payment-refused':
        return `Votre banque a refusé le paiement : votre commande pour ${day} est annulée.`;
      case 'not-placed':
        return `${stall.name} n'a pas pu prendre votre commande pour ${day}. Sa page vous dit pourquoi.`;
      default:
        return ended satisfies never;
    }
  }

  private named({ name, variant }: RanOut): string {
    return variant === undefined ? name : `${name} · ${variant}`;
  }
}
