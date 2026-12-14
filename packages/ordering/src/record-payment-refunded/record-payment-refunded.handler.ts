import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { Amount, OrderBooks, PaymentId, RefundId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordPaymentRefunded } from './record-payment-refunded';

@CommandHandler(RecordPaymentRefunded)
export class RecordPaymentRefundedHandler implements ICommandHandler<RecordPaymentRefunded> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, paymentId, refundId, amount, refundedAt }: RecordPaymentRefunded): Promise<void> {
    const { marketDay, orderId } = await this.payments.orderOf(new PaymentAccountId(accountId), new PaymentId(paymentId));
    const book = await this.orderBooks.forDay(marketDay);
    book.recordRefund(orderId, new RefundId(refundId), new Amount(amount), new Instant(refundedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
