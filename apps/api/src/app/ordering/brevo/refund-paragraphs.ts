import { RefundEmailSnapshot } from '@market-miam/ordering';
import { DayAtMarket } from './day-at-market';
import { EmailBlock, Paragraph } from './email-page';
import { Euros } from './euros';

export class RefundParagraphs {
  constructor(private readonly refund: RefundEmailSnapshot) {}

  blocks(): EmailBlock[] {
    const { stall, date, amount } = this.refund;
    return [
      new Paragraph(`${stall.name} vous a remboursé ${new Euros(amount).value()} sur votre carte pour votre commande du ${new DayAtMarket(date, stall.market).value()}.`),
      new Paragraph('Le remboursement peut mettre quelques jours à apparaître sur votre compte.'),
    ];
  }
}
