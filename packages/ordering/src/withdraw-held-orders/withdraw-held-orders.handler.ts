import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { UnansweredOrder, UnansweredOrders } from '../unanswered-orders';
import { WithdrawHeldOrders } from './withdraw-held-orders';

@CommandHandler(WithdrawHeldOrders)
export class WithdrawHeldOrdersHandler implements ICommandHandler<WithdrawHeldOrders> {
  constructor(
    private readonly unanswered: UnansweredOrders,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute({ vendorId, withdrawnAt }: WithdrawHeldOrders): Promise<void> {
    for (const order of await this.unanswered.awaitingAnswerFrom(vendorId)) {
      await this.withdraw(order, withdrawnAt);
    }
  }

  private async withdraw({ vendorId, marketId, date, orderId }: UnansweredOrder, withdrawnAt: Instant): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.withdraw(new OrderId(orderId), withdrawnAt);
    await this.orderBooks.save(book, day.vendorId());
  }
}
