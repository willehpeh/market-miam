import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AmendMarketSchedule } from './amend-market-schedule';
import { Calendars } from '../calendar';
import { ScheduleDay } from '../calendar/schedule/schedule-day';
import { ScheduleFrequency } from '../calendar/schedule/schedule-frequency';
import { Schedule } from '../calendar/schedule/schedule';
import { VendorId } from '@market-miam/shared-kernel';
import { ScheduleId } from '../calendar/schedule/schedule-id';
import { LocalDate } from '@market-miam/common';
import { Market } from '../market';

@CommandHandler(AmendMarketSchedule)
export class AmendMarketScheduleHandler implements ICommandHandler<AmendMarketSchedule> {
  constructor(private readonly calendars: Calendars) {
  }

  async execute(amendMarketSchedule: AmendMarketSchedule): Promise<void> {
    const vendorId = new VendorId(amendMarketSchedule.vendorId);
    const market = Market.from(amendMarketSchedule.market);
    const schedule = this.scheduleFrom(amendMarketSchedule);
    const calendar = await this.calendars.forVendor(vendorId);
    calendar.amendMarketSchedule(market, schedule);
    await this.calendars.save(calendar, vendorId);
  }

  private scheduleFrom(amendMarketSchedule: AmendMarketSchedule) {
    return new Schedule({
      id: new ScheduleId(amendMarketSchedule.scheduleId),
      startDate: new LocalDate(amendMarketSchedule.startDate),
      days: amendMarketSchedule.days.map(d => new ScheduleDay(d.day, d.startTime, d.endTime)),
      frequency: amendMarketSchedule.frequency ? new ScheduleFrequency(amendMarketSchedule.frequency) : undefined,
    });
  }
}
