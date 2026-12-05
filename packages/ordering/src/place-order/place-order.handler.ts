import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant, LocalDate } from '@market-miam/common';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { Merchants } from '../merchant';
import { OrderBookId, OrderBooks } from '../order';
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
    const [book, day, merchant] = await Promise.all([
      this.orderBooks.forDay(new OrderBookId(vendorId, new MarketId(held.marketId), new LocalDate(held.date))),
      this.tradingDays.forVendorAtMarketOn(vendorId, held.marketId, held.date),
      this.merchants.forVendor(vendorId),
    ]);
    if (!merchant.isPaidThrough(request.accountId)) {
      return;
    }
    book.place(vendorId, held, day, new Instant(request.receivedAt));
    await this.orderBooks.save(book, vendorId);
  }
}
