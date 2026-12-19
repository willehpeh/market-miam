import { RefundEmailSnapshot } from '@market-miam/ordering';
import { CustomerEmailWords } from './brevo-email';
import { EmailPage } from './email-page';
import { RefundParagraphs } from './refund-paragraphs';

export class OrderRefundedEmail implements CustomerEmailWords {
  private readonly page: EmailPage;

  constructor(private readonly refunded: RefundEmailSnapshot) {
    this.page = new EmailPage('Commande remboursée', new RefundParagraphs(refunded).blocks(), 'Voir ma commande', refunded.statusPage);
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
