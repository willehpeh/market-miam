import { Email, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { CustomerEmails, OrderEmail, OrderEnded, OrderEndedReason, OrderHandedOverWithoutCode, OrderLeftUncollected, OrderPaid, OrderReceived } from '../customer-emails';
import {
  CollectionCode,
  OrderBooks,
  OrderCancelled,
  OrderCollectedWithoutCode,
  OrderExpired,
  OrderId,
  OrderNotCollected,
  OrderNotPlaced,
  OrderPlaced,
  OrderRefused,
  OrderRefusedByClosing,
  OrderReleased,
  OrderWithdrawn,
  PaymentTaken,
  VendorMarketDay,
  VendorMarketDaySnapshot,
} from '../order';
import { StorefrontAddresses } from '../published-storefronts';
import { Stalls } from '../stalls';

type OrderEnding = OrderRefused | OrderRefusedByClosing | OrderExpired | OrderCancelled | OrderWithdrawn | OrderReleased;

type OrderOfTheDay = VendorMarketDaySnapshot & { orderId: string };

const ENDINGS: Record<OrderEnding['type'], OrderEndedReason> = {
  OrderRefused: 'refused',
  OrderRefusedByClosing: 'closed',
  OrderExpired: 'expired',
  OrderCancelled: 'cancelled',
  OrderWithdrawn: 'withdrawn',
  OrderReleased: 'released',
};

@CheckpointedProcessor('emails-customers')
export class EmailsCustomers implements Processor {
  constructor(
    private readonly emails: CustomerEmails,
    private readonly stalls: Stalls,
    private readonly addresses: StorefrontAddresses,
    private readonly orderBooks: OrderBooks,
  ) {}

  async handle(event: StoredEvent<OrderPlaced | OrderNotPlaced | OrderEnding | PaymentTaken | OrderCollectedWithoutCode | OrderNotCollected>): Promise<void> {
    switch (event.type) {
      case 'OrderPlaced':
        return this.orderReceived(event.payload);
      case 'OrderNotPlaced':
        return this.emailEnded(event.payload, 'not-placed', event.payload.customerEmail);
      case 'OrderRefused':
      case 'OrderRefusedByClosing':
      case 'OrderExpired':
      case 'OrderCancelled':
      case 'OrderWithdrawn':
      case 'OrderReleased':
        return this.orderEnded(event.payload, ENDINGS[event.type]);
      case 'PaymentTaken':
        return this.orderPaid(event.payload);
      case 'OrderCollectedWithoutCode':
        return this.orderHandedOverWithoutCode(event.payload);
      case 'OrderNotCollected':
        return this.orderLeftUncollected(event.payload);
    }
  }

  eventTypes(): string[] {
    return ['OrderPlaced', 'OrderNotPlaced', ...Object.keys(ENDINGS), 'PaymentTaken', 'OrderCollectedWithoutCode', 'OrderNotCollected'];
  }

  private async orderReceived(payload: OrderPlaced['payload']): Promise<void> {
    if (payload.customerEmail === SHREDDED) {
      return;
    }
    await this.emails.orderReceived(new OrderReceived(await this.orderEmail(payload, payload.customerEmail), new Instant(payload.answerBy)));
  }

  private async orderEnded(payload: OrderOfTheDay, reason: OrderEndedReason): Promise<void> {
    await this.emailEnded(payload, reason, await this.customerEmailOf(payload));
  }

  private async emailEnded(payload: OrderOfTheDay, reason: OrderEndedReason, to?: string): Promise<void> {
    if (to === undefined || to === SHREDDED) {
      return;
    }
    await this.emails.orderEnded(new OrderEnded(await this.orderEmail(payload, to), reason));
  }

  private async orderPaid(payload: PaymentTaken['payload']): Promise<void> {
    const to = await this.customerEmailOf(payload);
    if (to === SHREDDED || payload.code === SHREDDED) {
      return;
    }
    await this.emails.orderPaid(new OrderPaid(await this.orderEmail(payload, to), new CollectionCode(payload.code)));
  }

  private async orderHandedOverWithoutCode(payload: OrderOfTheDay): Promise<void> {
    const to = await this.customerEmailOf(payload);
    if (to === SHREDDED) {
      return;
    }
    await this.emails.orderHandedOverWithoutCode(new OrderHandedOverWithoutCode(await this.orderEmail(payload, to)));
  }

  private async orderLeftUncollected(payload: OrderOfTheDay): Promise<void> {
    const to = await this.customerEmailOf(payload);
    if (to === SHREDDED) {
      return;
    }
    await this.emails.orderLeftUncollected(new OrderLeftUncollected(await this.orderEmail(payload, to)));
  }

  private async customerEmailOf(payload: OrderOfTheDay): Promise<string> {
    const book = await this.orderBooks.forDay(VendorMarketDay.from(payload));
    return book.customerEmailOf(new OrderId(payload.orderId));
  }

  private async orderEmail(payload: OrderOfTheDay, to: string): Promise<OrderEmail> {
    const day = VendorMarketDay.from(payload);
    const orderId = new OrderId(payload.orderId);
    const stall = await this.stalls.on(day);
    return new OrderEmail(orderId, new Email(to), stall, day, this.addresses.orderPageAt(stall.subdomain(), day, orderId));
  }
}
