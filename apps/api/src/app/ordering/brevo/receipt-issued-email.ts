import { ReceiptIssuedSnapshot } from '@market-miam/ordering';
import { CustomerEmailWords } from './brevo-email';
import { EmailPage } from './email-page';

export class ReceiptIssuedEmail implements CustomerEmailWords {
  private readonly page: EmailPage;

  constructor(private readonly issued: ReceiptIssuedSnapshot) {
    this.page = new EmailPage('Reçu', [], 'Voir ma commande', issued.statusPage);
  }

  subject(): string {
    return `Reçu · ${this.issued.stall.name}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
