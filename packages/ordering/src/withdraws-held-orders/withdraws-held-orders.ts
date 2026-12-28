import { Instant } from '@market-miam/common';
import { CheckpointedProcessor, UnconvertedProcessor, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId, vendorIdFrom } from '@market-miam/shared-kernel';
import { PaymentAccountDisabled } from '../merchant/events';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { UnansweredOrder, UnansweredOrders } from '../unanswered-orders';

@CheckpointedProcessor('withdraws-held-orders')
export class WithdrawsHeldOrders implements UnconvertedProcessor {
  constructor(
    private readonly unanswered: UnansweredOrders,
    private readonly orderBooks: OrderBooks,
  ) {}

  async handle(event: StoredEvent<PaymentAccountDisabled>): Promise<void> {
    for (const order of await this.unanswered.awaitingAnswerFrom(new VendorId(vendorIdFrom(event)))) {
      await this.withdraw(order, new Instant(event.payload.disabledAt));
    }
  }

  eventTypes(): string[] {
    return ['PaymentAccountDisabled'];
  }

  private async withdraw({ vendorId, marketId, date, orderId }: UnansweredOrder, withdrawnAt: Instant): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.withdraw(new OrderId(orderId), withdrawnAt);
    await this.orderBooks.save(book, day.vendorId());
  }
}
