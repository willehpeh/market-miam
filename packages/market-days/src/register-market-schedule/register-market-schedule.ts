import { Command } from '@nestjs/cqrs';
import { MarketDetails } from '../market';
import { MarketScheduleParams } from '../calendar/market-schedule-params';
import { ScheduleDetails } from '../calendar/schedule/schedule';

export class RegisterMarketSchedule extends Command<void> {
  readonly vendorId: string;
  readonly market: MarketDetails;
  readonly schedule: ScheduleDetails;

  constructor({ vendorId, market, ...schedule }: MarketScheduleParams) {
    super();
    this.vendorId = vendorId;
    this.market = market;
    this.schedule = schedule;
  }
}
