import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { CodeEntryOutcome, CollectionCode, OrderBooks, VendorMarketDay } from '../order';
import { EnterCode } from './enter-code';

@CommandHandler(EnterCode)
export class EnterCodeHandler implements ICommandHandler<EnterCode> {
  constructor(
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date, code }: EnterCode): Promise<CodeEntryOutcome> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    const entry = book.enterCode(new CollectionCode(code), this.clock.now());
    await this.orderBooks.save(book, day.vendorId());
    return entry;
  }
}
