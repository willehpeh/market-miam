import { Command } from '@nestjs/cqrs';
import { MarketDetails } from '../market';

type RegisterMarketScheduleParams = {
  vendorId: string;
  scheduleId: string;
  startDate: string;
  market: MarketDetails;
  days: { day: string; startTime?: string; endTime?: string }[];
  frequency?: { weeks: number } | 'once';
}

export class RegisterMarketSchedule extends Command<void> {
  readonly vendorId: string;
  readonly scheduleId: string;
  readonly startDate: string;
  readonly market: MarketDetails;
  readonly days: { day: string; startTime?: string; endTime?: string }[];
  readonly frequency?: { weeks: number } | 'once';

  constructor(params: RegisterMarketScheduleParams) {
    super();
    this.vendorId = params.vendorId;
    this.scheduleId = params.scheduleId;
    this.startDate = params.startDate;
    this.market = params.market;
    this.days = params.days;
    this.frequency = params.frequency;
  }
}
