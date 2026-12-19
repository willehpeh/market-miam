import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OnlineOrdersPauses } from '../online-orders-pause';
import { VendorMarketDay } from '../order';
import { PauseOnlineOrders } from './pause-online-orders';

@CommandHandler(PauseOnlineOrders)
export class PauseOnlineOrdersHandler implements ICommandHandler<PauseOnlineOrders> {
  constructor(
    private readonly pauses: OnlineOrdersPauses,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date, minutes }: PauseOnlineOrders): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const pause = await this.pauses.forDay(day);
    pause.begin(this.clock.now(), minutes);
    await this.pauses.save(pause, day.vendorId());
  }
}
