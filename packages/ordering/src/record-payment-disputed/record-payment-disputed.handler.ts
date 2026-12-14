import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { Amount, OrderBooks, PaymentId, DisputeId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordPaymentDisputed } from './record-payment-disputed';

@CommandHandler(RecordPaymentDisputed)
export class RecordPaymentDisputedHandler implements ICommandHandler<RecordPaymentDisputed> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, paymentId, disputeId, amount, disputedAt }: RecordPaymentDisputed): Promise<void> {
    const { marketDay, orderId } = await this.payments.orderOf(new PaymentAccountId(accountId), new PaymentId(paymentId));
    const book = await this.orderBooks.forDay(marketDay);
    book.recordDispute(orderId, new DisputeId(disputeId), new Amount(amount), new Instant(disputedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
