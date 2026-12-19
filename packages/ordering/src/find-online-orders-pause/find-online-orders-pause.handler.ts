import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OnlineOrdersPauses, OnlineOrdersPauseView } from '../online-orders-pause';
import { VendorMarketDay } from '../order';
import { FindOnlineOrdersPause } from './find-online-orders-pause';

@QueryHandler(FindOnlineOrdersPause)
export class FindOnlineOrdersPauseHandler implements IQueryHandler<FindOnlineOrdersPause> {
  constructor(
    private readonly pauses: OnlineOrdersPauses,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date }: FindOnlineOrdersPause): Promise<OnlineOrdersPauseView> {
    const pause = await this.pauses.forDay(VendorMarketDay.from({ vendorId, marketId, date }));
    return pause.viewAt(this.clock.now());
  }
}
