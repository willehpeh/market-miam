import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RegisterMarketSchedule } from './register-market-schedule';
import { Calendars } from '../calendar';
import { Schedule } from '../calendar/schedule/schedule';
import { VendorId } from '@market-miam/shared-kernel';
import { Market } from '../market';
import { MarketSchedule } from '../calendar/market-schedule';

@CommandHandler(RegisterMarketSchedule)
export class RegisterMarketScheduleHandler implements ICommandHandler<RegisterMarketSchedule> {
  constructor(private readonly calendars: Calendars) {
  }

  async execute(command: RegisterMarketSchedule): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const marketSchedule = new MarketSchedule(Market.from(command.market), Schedule.from(command.schedule));
    const calendar = await this.calendars.forVendor(vendorId);
    calendar.registerMarketSchedule(marketSchedule);
    await this.calendars.save(calendar, vendorId);
  }
}
