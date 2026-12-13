import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { CollectionCodes } from '../collection-codes';
import { OrderBooks, PaymentId } from '../order';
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

  async execute({ accountId, paymentId, receivedAt }: RecordPaymentTaken): Promise<void> {
    const { marketDay, orderId } = await this.payments.orderOf(new PaymentAccountId(accountId), new PaymentId(paymentId));
    const book = await this.orderBooks.forDay(marketDay);
    book.recordPayment(orderId, this.codes.next(), new Instant(receivedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
