import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { Merchants } from '../merchant';
import { OnlineOrdersPauses } from '../online-orders-pause';
import { OrderBooks } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { CheckoutId, Payments } from '../payments';
import { TradingDays } from '../trading-days';
import { PlaceOrder } from './place-order';

@CommandHandler(PlaceOrder)
export class PlaceOrderHandler implements ICommandHandler<PlaceOrder> {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
    private readonly tradingDays: TradingDays,
    private readonly pauses: OnlineOrdersPauses,
    private readonly merchants: Merchants,
  ) {}

  async execute(command: PlaceOrder): Promise<void> {
    const accountId = new PaymentAccountId(command.accountId);
    const checkout = await this.payments.completedCheckout(accountId, new CheckoutId(command.checkoutId));
    const { marketDay, order: held } = checkout;
    const vendorId = marketDay.vendorId();
    const [book, day, pause, merchant] = await Promise.all([
      this.orderBooks.forDay(marketDay),
      this.tradingDays.on(marketDay),
      this.pauses.forDay(marketDay),
      this.merchants.forVendor(vendorId),
    ]);
    if (!merchant.isPaidThrough(accountId)) {
      return;
    }
    const placedAt = new Instant(command.placedAt);
    book.place(held, merchant.tradingOn(day.withOrdersPaused(pause.isPausedAt(placedAt))), placedAt);
    await this.orderBooks.save(book, vendorId);
  }
}
