import { OrderEmailSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph, PrivacyFootnote } from './email-page';

export class OrderHandedOverWithoutCodeEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly handedOver: OrderEmailSnapshot) {
    const { stall, date, statusPage } = handedOver;
    this.page = new EmailPage(
      'Commande remise sans code',
      [
        new Paragraph(`${stall.name} a remis votre commande pour ${new DayAtMarket(date, stall.market).value()} sans votre code.`),
        new Paragraph(`Si ce n'est pas vous qui l'avez retirée, répondez à cet email : ${stall.name} vous répondra.`),
      ],
      'Voir ma commande',
      statusPage,
      [new PrivacyFootnote(handedOver.privacyPolicy)],
    );
  }

  subject(): string {
    return `Commande remise sans code · ${this.handedOver.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
