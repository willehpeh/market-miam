import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { Amount, OrderBooks, PaymentId, RefundId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordRefundFailed } from './record-refund-failed';

@CommandHandler(RecordRefundFailed)
export class RecordRefundFailedHandler implements ICommandHandler<RecordRefundFailed> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, paymentId, refundId, amount, failedAt }: RecordRefundFailed): Promise<void> {
    const { marketDay, orderId } = await this.payments.orderOf(new PaymentAccountId(accountId), new PaymentId(paymentId));
    const book = await this.orderBooks.forDay(marketDay);
    book.recordRefundFailure(orderId, new RefundId(refundId), new Amount(amount), new Instant(failedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
