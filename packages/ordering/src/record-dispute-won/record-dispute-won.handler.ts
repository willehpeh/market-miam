import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, DisputeId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordDisputeWon } from './record-dispute-won';

@CommandHandler(RecordDisputeWon)
export class RecordDisputeWonHandler implements ICommandHandler<RecordDisputeWon> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, disputeId, wonAt }: RecordDisputeWon): Promise<void> {
    const account = new PaymentAccountId(accountId);
    const dispute = new DisputeId(disputeId);
    const { payment, state } = await this.payments.raisedDispute(account, dispute);
    if (state !== 'won') {
      return;
    }
    const { marketDay, orderId } = await this.payments.orderOf(account, payment);
    const book = await this.orderBooks.forDay(marketDay);
    book.recordDisputeWon(orderId, dispute, new Instant(wonAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
