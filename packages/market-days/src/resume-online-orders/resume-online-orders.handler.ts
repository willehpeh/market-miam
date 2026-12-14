import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { Clock, LocalDate } from '@market-miam/common';
import { MarketDayId, MarketDays } from '../market-day';
import { ResumeOnlineOrders } from './resume-online-orders';

@CommandHandler(ResumeOnlineOrders)
export class ResumeOnlineOrdersHandler implements ICommandHandler<ResumeOnlineOrders> {
  constructor(private readonly marketDays: MarketDays,
              private readonly clock: Clock) {}

  async execute({ vendorId, marketId, date }: ResumeOnlineOrders): Promise<void> {
    const vendor = new VendorId(vendorId);
    const marketDay = await this.marketDays.forVendorAtMarketOn(vendor, new MarketDayId(new MarketId(marketId), new LocalDate(date)));
    marketDay.resumeOnlineOrders(this.clock.now().inParis().time());
    await this.marketDays.save(marketDay, vendor);
  }
}
