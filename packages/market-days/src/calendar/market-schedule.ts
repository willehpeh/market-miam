import { MarketId } from '@market-miam/shared-kernel';
import { Market } from '../market';
import { Schedule } from './schedule/schedule';
import { ScheduleId } from './schedule/schedule-id';
import { MarketScheduleRegistered } from './events';

export class MarketSchedule {
  constructor(private readonly _market: Market, private readonly _schedule: Schedule) {}

  id(): ScheduleId {
    return this._schedule.id();
  }

  isAt(marketId: MarketId): boolean {
    return this._market.isAt(marketId);
  }

  value(): MarketScheduleRegistered['payload'] {
    return { market: this._market.value(), ...this._schedule.value() };
  }
}
