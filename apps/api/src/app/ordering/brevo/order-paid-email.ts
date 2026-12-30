import { OrderPaidSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { CodeBlock, EmailPage, Paragraph, PrivacyFootnote } from './email-page';

export class OrderPaidEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly paid: OrderPaidSnapshot) {
    const { stall, date, code, statusPage } = paid;
    this.page = new EmailPage(
      'Commande acceptée',
      [
        new Paragraph(`${stall.name} a accepté votre commande pour ${new DayAtMarket(date, stall.market).value()}. Votre carte est débitée.`),
        new CodeBlock('Votre code de retrait', code),
        new Paragraph(`Montrez ce code au stand de ${stall.name} pour retirer votre commande.`),
      ],
      'Voir ma commande',
      statusPage,
      [new PrivacyFootnote(paid.privacyPolicy)],
    );
  }

  subject(): string {
    return `Commande acceptée · ${this.paid.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
