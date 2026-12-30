import { Instant } from '@market-miam/common';
import { OrderReceivedSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph, PrivacyFootnote } from './email-page';

export class OrderReceivedEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly received: OrderReceivedSnapshot) {
    this.page = new EmailPage('Commande reçue', [new Paragraph(this.receivedLine()), new Paragraph(this.holdLine())], 'Suivre ma commande', received.statusPage, [new PrivacyFootnote(received.privacyPolicy)]);
  }

  subject(): string {
    return `Commande reçue · ${this.received.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }

  private receivedLine(): string {
    const { stall, date } = this.received;
    return `${stall.name} a bien reçu votre commande pour ${new DayAtMarket(date, stall.market).value()}.`;
  }

  private holdLine(): string {
    const time = new Instant(this.received.answerBy).inParis().time().value().replace(':', ' h ');
    return `${this.received.stall.name} a jusqu'à ${time} pour l'accepter. D'ici là, votre carte n'est pas débitée : elle ne le sera que si votre commande est acceptée.`;
  }
}
