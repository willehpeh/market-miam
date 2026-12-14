import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { Clock, LocalDate } from '@market-miam/common';
import { MarketDayId, MarketDays, PauseDuration } from '../market-day';
import { PauseOnlineOrders } from './pause-online-orders';

@CommandHandler(PauseOnlineOrders)
export class PauseOnlineOrdersHandler implements ICommandHandler<PauseOnlineOrders> {
  constructor(private readonly marketDays: MarketDays,
              private readonly clock: Clock) {}

  async execute({ vendorId, marketId, date, minutes }: PauseOnlineOrders): Promise<void> {
    const vendor = new VendorId(vendorId);
    const marketDay = await this.marketDays.forVendorAtMarketOn(vendor, new MarketDayId(new MarketId(marketId), new LocalDate(date)));
    const now = this.clock.now();
    marketDay.pauseOnlineOrders(now.inParis().time(), minutes === undefined ? undefined : new PauseDuration(minutes).after(now));
    await this.marketDays.save(marketDay, vendor);
  }
}
