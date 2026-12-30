import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { OrderBooks } from '../order';
import { RefuseOrdersForSoldOutDish } from './refuse-orders-for-sold-out-dish';

@CommandHandler(RefuseOrdersForSoldOutDish)
export class RefuseOrdersForSoldOutDishHandler implements ICommandHandler<RefuseOrdersForSoldOutDish> {
  constructor(private readonly orderBooks: OrderBooks) {}

  async execute({ day, dish, soldOutAt }: RefuseOrdersForSoldOutDish): Promise<void> {
    const book = await this.orderBooks.forDay(day);
    book.refuseForSoldOutDish(dish, soldOutAt);
    await this.orderBooks.save(book, day.vendorId());
  }
}
