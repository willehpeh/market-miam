import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { VendorMarketDay } from '../order';
import { Stalls } from '../stalls';
import { FindOperatorAlarms } from './find-operator-alarms';
import { ListedOperatorAlarm } from './listed-operator-alarm';
import { OperatorAlarm } from './operator-alarm';
import { OperatorAlarms } from './operator-alarms';

@QueryHandler(FindOperatorAlarms)
export class FindOperatorAlarmsHandler implements IQueryHandler<FindOperatorAlarms> {
  constructor(
    private readonly alarms: OperatorAlarms,
    private readonly stalls: Stalls,
  ) {}

  async execute(): Promise<ListedOperatorAlarm[]> {
    const alarms = await this.alarms.newestFirst();
    return Promise.all(alarms.map((alarm) => this.listed(alarm)));
  }

  private async listed(alarm: OperatorAlarm): Promise<ListedOperatorAlarm> {
    const stall = await this.stalls.findOn(VendorMarketDay.from(alarm));
    return { ...alarm, ...(stall && { subdomain: stall.subdomain().value(), stall: stall.value().name, market: stall.value().market }) };
  }
}
