import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant, LocalDate } from '@market-miam/common';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { Merchants } from '../merchant';
import { OrderBooks, VendorMarketDay } from '../order';
import { Payments } from '../payments';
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

  async execute(request: PlaceOrder): Promise<void> {
    const checkout = await this.payments.completedCheckout(request.checkoutId, request.accountId);
    const vendorId = new VendorId(checkout.vendorId);
    const held = checkout.order;
    const marketDay = new VendorMarketDay(vendorId, new MarketId(held.marketId), new LocalDate(held.date));
    const [book, day, merchant] = await Promise.all([
      this.orderBooks.forDay(marketDay),
      this.tradingDays.on(marketDay),
      this.merchants.forVendor(vendorId),
    ]);
    if (!merchant.isPaidThrough(request.accountId)) {
      return;
    }
    book.place(held, day, new Instant(request.receivedAt));
    await this.orderBooks.save(book, vendorId);
  }
}
