import { RefundEmailSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { EmailPage, PrivacyFootnote } from './email-page';
import { RefundParagraphs } from './refund-paragraphs';

export class OrderRefundedEmail implements EmailWords {
  private readonly page: EmailPage;

  constructor(private readonly refunded: RefundEmailSnapshot) {
    this.page = new EmailPage('Commande remboursée', new RefundParagraphs(refunded).blocks(), 'Voir ma commande', refunded.statusPage, [new PrivacyFootnote(refunded.privacyPolicy)]);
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
