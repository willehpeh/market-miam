import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { Amount, CollectionCodes, OrderBooks, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordPaymentTaken } from './record-payment-taken';

@CommandHandler(RecordPaymentTaken)
export class RecordPaymentTakenHandler implements ICommandHandler<RecordPaymentTaken> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
    private readonly codes: CollectionCodes,
  ) {}

  async execute({ accountId, paymentId, amount, receivedAt }: RecordPaymentTaken): Promise<void> {
    const { marketDay, orderId } = await this.payments.orderOf(new PaymentAccountId(accountId), new PaymentId(paymentId));
    const book = await this.orderBooks.forDay(marketDay);
    book.recordPayment(orderId, this.codes, new Amount(amount), new Instant(receivedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
