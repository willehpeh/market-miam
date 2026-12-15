import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, RefundId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordPaymentRefunded } from './record-payment-refunded';

@CommandHandler(RecordPaymentRefunded)
export class RecordPaymentRefundedHandler implements ICommandHandler<RecordPaymentRefunded> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, refundId, refundedAt }: RecordPaymentRefunded): Promise<void> {
    const account = new PaymentAccountId(accountId);
    const refund = new RefundId(refundId);
    const { payment, amount, state } = await this.payments.issuedRefund(account, refund);
    if (state !== 'refunded') {
      return;
    }
    const { marketDay, orderId } = await this.payments.orderOf(account, payment);
    const book = await this.orderBooks.forDay(marketDay);
    book.recordRefund(orderId, refund, amount, new Instant(refundedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
