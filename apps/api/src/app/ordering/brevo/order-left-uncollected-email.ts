import { OrderEmailSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph, PrivacyFootnote } from './email-page';

export class OrderLeftUncollectedEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly leftUncollected: OrderEmailSnapshot) {
    const { stall, date, statusPage } = leftUncollected;
    this.page = new EmailPage(
      'Commande non retirée',
      [
        new Paragraph(`${stall.name} n'a pas enregistré le retrait de votre commande pour ${new DayAtMarket(date, stall.market).value()}.`),
        new Paragraph(`Si vous l'avez retirée, ou pour toute question, répondez à cet email : ${stall.name} vous répondra.`),
      ],
      'Voir ma commande',
      statusPage,
      [new PrivacyFootnote(leftUncollected.privacyPolicy)],
    );
  }

  subject(): string {
    return `Commande non retirée · ${this.leftUncollected.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
