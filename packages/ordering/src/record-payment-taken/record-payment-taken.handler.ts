import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { CollectionCodes, OrderBooks, PaymentId } from '../order';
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
    const account = new PaymentAccountId(accountId);
    const payment = new PaymentId(paymentId);
    const { marketDay, orderId } = await this.payments.orderOf(account, payment);
    const amount = await this.payments.amountTaken(account, payment);
    const book = await this.orderBooks.forDay(marketDay);
    book.recordPayment(orderId, this.codes, amount, new Instant(receivedAt));
    await this.orderBooks.save(book, marketDay.vendorId());
  }
}
