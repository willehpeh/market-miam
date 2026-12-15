import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, DisputeId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordPaymentDisputed } from './record-payment-disputed';

@CommandHandler(RecordPaymentDisputed)
export class RecordPaymentDisputedHandler implements ICommandHandler<RecordPaymentDisputed> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ accountId, disputeId, disputedAt }: RecordPaymentDisputed): Promise<void> {
    const account = new PaymentAccountId(accountId);
    const dispute = new DisputeId(disputeId);
    const { payment, amount } = await this.payments.raisedDispute(account, dispute);
    const { marketDay, orderId } = await this.payments.orderOf(account, payment);
    const book = await this.orderBooks.forDay(marketDay);
    book.recordDispute(orderId, dispute, amount, new Instant(disputedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
