import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, DisputeId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordDisputeLost } from './record-dispute-lost';

@CommandHandler(RecordDisputeLost)
export class RecordDisputeLostHandler implements ICommandHandler<RecordDisputeLost> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, disputeId, lostAt }: RecordDisputeLost): Promise<void> {
    const account = new PaymentAccountId(accountId);
    const dispute = new DisputeId(disputeId);
    const { payment, state } = await this.payments.raisedDispute(account, dispute);
    if (state !== 'lost') {
      return;
    }
    const { marketDay, orderId } = await this.payments.orderOf(account, payment);
    const book = await this.orderBooks.forDay(marketDay);
    book.recordDisputeLost(orderId, dispute, new Instant(lostAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
