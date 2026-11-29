import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RegisterMarketSchedule } from './register-market-schedule';
import { Calendars } from '../calendar';
import { Schedule } from '../calendar/schedule/schedule';
import { VendorId } from '@market-miam/shared-kernel';
import { Market } from '../market';

@CommandHandler(RegisterMarketSchedule)
export class RegisterMarketScheduleHandler implements ICommandHandler<RegisterMarketSchedule> {
  constructor(private readonly calendars: Calendars) {
  }

  async execute(registerMarketSchedule: RegisterMarketSchedule): Promise<void> {
    const vendorId = new VendorId(registerMarketSchedule.vendorId);
    const market = Market.from(registerMarketSchedule.market);
    const schedule = Schedule.from(registerMarketSchedule);
    const calendar = await this.calendars.forVendor(vendorId);
    calendar.registerMarketSchedule(
      market,
      schedule
    );
    await this.calendars.save(calendar, vendorId);
  }
}
