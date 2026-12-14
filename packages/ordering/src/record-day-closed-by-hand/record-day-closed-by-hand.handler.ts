import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { OrderBooks } from '../order';
import { RecordDayClosedByHand } from './record-day-closed-by-hand';

@CommandHandler(RecordDayClosedByHand)
export class RecordDayClosedByHandHandler implements ICommandHandler<RecordDayClosedByHand> {
  constructor(private readonly orderBooks: OrderBooks) {}

  async execute({ day, closedAt }: RecordDayClosedByHand): Promise<void> {
    const book = await this.orderBooks.forDay(day);
    book.closeByHand(closedAt);
    await this.orderBooks.save(book, day.vendorId());
  }
}
