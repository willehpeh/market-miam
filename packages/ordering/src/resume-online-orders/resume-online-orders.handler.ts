import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OnlineOrdersPauses } from '../online-orders-pause';
import { VendorMarketDay } from '../order';
import { ResumeOnlineOrders } from './resume-online-orders';

@CommandHandler(ResumeOnlineOrders)
export class ResumeOnlineOrdersHandler implements ICommandHandler<ResumeOnlineOrders> {
  constructor(
    private readonly pauses: OnlineOrdersPauses,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date }: ResumeOnlineOrders): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const orders = await this.pauses.forDay(day);
    orders.resume(this.clock.now());
    await this.pauses.save(orders, day.vendorId());
  }
}
