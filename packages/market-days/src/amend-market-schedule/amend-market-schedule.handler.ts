import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AmendMarketSchedule } from './amend-market-schedule';
import { Calendars } from '../calendar';
import { Schedule } from '../calendar/schedule/schedule';
import { VendorId } from '@market-miam/shared-kernel';
import { Market } from '../market';

@CommandHandler(AmendMarketSchedule)
export class AmendMarketScheduleHandler implements ICommandHandler<AmendMarketSchedule> {
  constructor(private readonly calendars: Calendars) {
  }

  async execute(command: AmendMarketSchedule): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const market = Market.from(command.market);
    const schedule = Schedule.from(command.schedule);
    const calendar = await this.calendars.forVendor(vendorId);
    calendar.amendMarketSchedule(market, schedule);
    await this.calendars.save(calendar, vendorId);
  }
}
