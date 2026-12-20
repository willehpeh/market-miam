import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OnlineOrdersPauses } from '../online-orders-pause';
import { VendorMarketDay } from '../order';
import { TradingDays } from '../trading-days';
import { PauseOnlineOrders } from './pause-online-orders';

@CommandHandler(PauseOnlineOrders)
export class PauseOnlineOrdersHandler implements ICommandHandler<PauseOnlineOrders> {
  constructor(
    private readonly pauses: OnlineOrdersPauses,
    private readonly tradingDays: TradingDays,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date, length }: PauseOnlineOrders): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const [tradingDay, orders] = await Promise.all([this.tradingDays.on(day), this.pauses.forDay(day)]);
    tradingDay.pause(orders, this.clock.now(), length);
    await this.pauses.save(orders, day.vendorId());
  }
}
