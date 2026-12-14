import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, PaymentId, DisputeId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordDisputeWon } from './record-dispute-won';

@CommandHandler(RecordDisputeWon)
export class RecordDisputeWonHandler implements ICommandHandler<RecordDisputeWon> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, paymentId, disputeId, wonAt }: RecordDisputeWon): Promise<void> {
    const { marketDay, orderId } = await this.payments.orderOf(new PaymentAccountId(accountId), new PaymentId(paymentId));
    const book = await this.orderBooks.forDay(marketDay);
    book.recordDisputeWon(orderId, new DisputeId(disputeId), new Instant(wonAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
