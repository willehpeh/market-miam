import { OrderRefundedSnapshot } from '@market-miam/ordering';
import { CustomerEmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph } from './email-page';
import { Euros } from './euros';

export class OrderRefundedEmail implements CustomerEmailWords {
  private readonly page: EmailPage;

  constructor(private readonly refunded: OrderRefundedSnapshot) {
    const { stall, date, amount, statusPage } = refunded;
    this.page = new EmailPage(
      'Commande remboursée',
      [
        new Paragraph(`${stall.name} vous a remboursé ${new Euros(amount).value()} sur votre carte pour votre commande du ${new DayAtMarket(date, stall.market).value()}.`),
        new Paragraph('Le remboursement peut mettre quelques jours à apparaître sur votre compte.'),
      ],
      'Voir ma commande',
      statusPage,
    );
  }

  subject(): string {
    return `Commande remboursée · ${this.refunded.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
