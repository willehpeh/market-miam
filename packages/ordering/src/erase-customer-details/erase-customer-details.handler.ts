import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { MarketDayKeyStore } from '../personal-data';
import { CustomerDetailsErasures } from './customer-details-erasures';
import { EraseCustomerDetails } from './erase-customer-details';

@CommandHandler(EraseCustomerDetails)
export class EraseCustomerDetailsHandler implements ICommandHandler<EraseCustomerDetails> {
  constructor(
    private readonly keys: MarketDayKeyStore,
    private readonly clock: Clock,
    private readonly erasures: CustomerDetailsErasures,
  ) {}

  async execute(): Promise<void> {
    const today = this.clock.now().inParis().date();
    await this.keys.deleteBefore(today);
    await this.erasures.record(today.plusDays(-1));
  }
}
