import { RefundEmailSnapshot } from '@market-miam/ordering';
import { CustomerEmailWords } from './brevo-email';
import { DayAtMarket } from './day-at-market';
import { EmailPage, Paragraph } from './email-page';
import { Euros } from './euros';

export class RefundMadeEmail implements CustomerEmailWords {
  private readonly page: EmailPage;
  private readonly amount: string;

  constructor(private readonly made: RefundEmailSnapshot) {
    const { stall, date, statusPage } = made;
    this.amount = new Euros(made.amount).value();
    this.page = new EmailPage(
      `Remboursement de ${this.amount}`,
      [
        new Paragraph(`${stall.name} vous a remboursé ${this.amount} sur votre carte pour votre commande du ${new DayAtMarket(date, stall.market).value()}.`),
        new Paragraph('Le remboursement peut mettre quelques jours à apparaître sur votre compte.'),
      ],
      'Voir ma commande',
      statusPage,
    );
  }

  subject(): string {
    return `Remboursement de ${this.amount} · ${this.made.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
