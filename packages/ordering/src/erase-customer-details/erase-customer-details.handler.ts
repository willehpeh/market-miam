import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { MarketDayKeyStore } from '../personal-data';
import { EraseCustomerDetails } from './erase-customer-details';

@CommandHandler(EraseCustomerDetails)
export class EraseCustomerDetailsHandler implements ICommandHandler<EraseCustomerDetails> {
  constructor(
    private readonly keys: MarketDayKeyStore,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<void> {
    await this.keys.deleteBefore(this.clock.now().inParis().date());
  }
}
