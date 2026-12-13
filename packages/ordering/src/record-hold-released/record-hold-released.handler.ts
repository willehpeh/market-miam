import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordHoldReleased } from './record-hold-released';

@CommandHandler(RecordHoldReleased)
export class RecordHoldReleasedHandler implements ICommandHandler<RecordHoldReleased> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, paymentId, releasedAt }: RecordHoldReleased): Promise<void> {
    const { marketDay, orderId } = await this.payments.orderOf(new PaymentAccountId(accountId), new PaymentId(paymentId));
    const book = await this.orderBooks.forDay(marketDay);
    book.recordHoldRelease(orderId, new Instant(releasedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
