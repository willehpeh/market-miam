import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, PaymentId, DisputeId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordDisputeLost } from './record-dispute-lost';

@CommandHandler(RecordDisputeLost)
export class RecordDisputeLostHandler implements ICommandHandler<RecordDisputeLost> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, paymentId, disputeId, lostAt }: RecordDisputeLost): Promise<void> {
    const { marketDay, orderId } = await this.payments.orderOf(new PaymentAccountId(accountId), new PaymentId(paymentId));
    const book = await this.orderBooks.forDay(marketDay);
    book.recordDisputeLost(orderId, new DisputeId(disputeId), new Instant(lostAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
