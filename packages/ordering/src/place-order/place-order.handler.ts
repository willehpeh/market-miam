import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant, LocalDate } from '@market-miam/common';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { Merchants } from '../merchant';
import { OrderBooks, VendorMarketDay } from '../order';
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
    private readonly merchants: Merchants,
  ) {}

  async execute(command: PlaceOrder): Promise<void> {
    const accountId = new PaymentAccountId(command.accountId);
    const checkout = await this.payments.completedCheckout(accountId, new CheckoutId(command.checkoutId).value());
    const vendorId = new VendorId(checkout.vendorId);
    const requested = checkout.order;
    const marketDay = new VendorMarketDay(vendorId, new MarketId(requested.marketId), new LocalDate(requested.date));
    const [book, day, merchant] = await Promise.all([
      this.orderBooks.forDay(marketDay),
      this.tradingDays.on(marketDay),
      this.merchants.forVendor(vendorId),
    ]);
    if (!merchant.isPaidThrough(accountId)) {
      return;
    }
    book.place(requested, day, new Instant(command.receivedAt));
    await this.orderBooks.save(book, vendorId);
  }
}
