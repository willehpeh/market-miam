import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, RefundId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordRefundFailed } from './record-refund-failed';

@CommandHandler(RecordRefundFailed)
export class RecordRefundFailedHandler implements ICommandHandler<RecordRefundFailed> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, refundId, failedAt }: RecordRefundFailed): Promise<void> {
    const account = new PaymentAccountId(accountId);
    const refund = new RefundId(refundId);
    const { payment, amount, state } = await this.payments.issuedRefund(account, refund);
    if (state !== 'failed') {
      return;
    }
    const { marketDay, orderId } = await this.payments.orderOf(account, payment);
    const book = await this.orderBooks.forDay(marketDay);
    book.recordRefundFailure(orderId, refund, amount, new Instant(failedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
