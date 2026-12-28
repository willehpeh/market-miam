import { Instant } from '@market-miam/common';
import { OrderReceivedSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph, PrivacyFootnote } from './email-page';

export class OrderReceivedEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly received: OrderReceivedSnapshot) {
    this.page = new EmailPage('Demande reçue', [new Paragraph(this.receivedLine()), new Paragraph(this.holdLine())], 'Suivre ma demande', received.statusPage, [new PrivacyFootnote(received.privacyPolicy)]);
  }

  subject(): string {
    return `Demande reçue · ${this.received.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }

  private receivedLine(): string {
    const { stall, date } = this.received;
    return `${stall.name} a bien reçu votre demande pour ${new DayAtMarket(date, stall.market).value()}.`;
  }

  private holdLine(): string {
    const time = new Instant(this.received.answerBy).inParis().time().value().replace(':', ' h ');
    return `${this.received.stall.name} a jusqu'à ${time} pour l'accepter. D'ici là, votre carte est seulement réservée : elle n'est débitée que si la commande est acceptée.`;
  }
}
