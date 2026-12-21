import { Instant } from '@market-miam/common';
import { OrderToAnswerSnapshot } from '@market-miam/ordering';
import { CustomerEmailWords } from './brevo-email';
import { EmailPage, Paragraph } from './email-page';
import { Euros } from './euros';

export class OrderToAnswerEmail implements CustomerEmailWords {
  private readonly page: EmailPage;

  constructor(private readonly toAnswer: OrderToAnswerSnapshot) {
    const { number, total, answerBy, liveScreen } = toAnswer;
    const time = new Instant(answerBy).inParis().time().value().replace(':', ' h ');
    this.page = new EmailPage(
      'Nouvelle commande',
      [
        new Paragraph(`Commande n°\u00a0${number} · ${new Euros(total).value()}`),
        new Paragraph(`À accepter ou refuser avant ${time}. Passé ce délai, elle expire et la carte du client est libérée.`),
      ],
      'Répondre à la commande',
      liveScreen,
    );
  }

  subject(): string {
    return `Nouvelle commande n°\u00a0${this.toAnswer.number}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
