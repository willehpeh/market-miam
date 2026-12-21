import { OrderToAnswerSnapshot } from '@market-miam/ordering';
import { CustomerEmailWords } from './brevo-email';
import { EmailPage } from './email-page';

export class OrderToAnswerEmail implements CustomerEmailWords {
  private readonly page: EmailPage;

  constructor(toAnswer: OrderToAnswerSnapshot) {
    this.page = new EmailPage('Nouvelle commande', [], 'Répondre à la commande', toAnswer.liveScreen);
  }

  subject(): string {
    return 'Nouvelle commande';
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
