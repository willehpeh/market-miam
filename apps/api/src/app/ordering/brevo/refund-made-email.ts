import { RefundEmailSnapshot } from '@market-miam/ordering';
import { EmailWords } from './brevo-email';
import { EmailPage, PrivacyFootnote } from './email-page';
import { Euros } from './euros';
import { RefundParagraphs } from './refund-paragraphs';

export class RefundMadeEmail implements EmailWords {
  private readonly page: EmailPage;
  private readonly title: string;

  constructor(private readonly made: RefundEmailSnapshot) {
    this.title = `Remboursement de ${new Euros(made.amount).value()}`;
    this.page = new EmailPage(this.title, new RefundParagraphs(made).blocks(), 'Voir ma commande', made.statusPage, [new PrivacyFootnote(made.privacyPolicy)]);
  }

  subject(): string {
    return `${this.title} · ${this.made.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
