import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { OrderBooks } from '../order';
import { RecordDayReopened } from './record-day-reopened';

@CommandHandler(RecordDayReopened)
export class RecordDayReopenedHandler implements ICommandHandler<RecordDayReopened> {
  constructor(private readonly orderBooks: OrderBooks) {}

  async execute({ day, reopenedAt }: RecordDayReopened): Promise<void> {
    const book = await this.orderBooks.forDay(day);
    book.reopen(reopenedAt);
    await this.orderBooks.save(book, day.vendorId());
  }
}
