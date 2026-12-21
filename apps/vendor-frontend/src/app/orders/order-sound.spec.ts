import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OrdersFacade } from './orders.facade';
import { provideOrders } from './orders.providers';
import { ListedOrderView } from './listed-order';
import { listedOrder } from './listed-order.builder';
import { OrderChanges } from './order-changes';
import { FakeOrderChanges } from './fake.order-changes';
import { provideNotifications } from '../core/notifications/notifications.providers';

abstract class OrderSound {
  abstract play(): void;
}

class FakeOrderSound implements OrderSound {
  private played = 0;

  play(): void {
    this.played += 1;
  }

  timesPlayed(): number {
    return this.played;
  }
}

class OrdersHeard {
  readonly sound = new FakeOrderSound();
  private readonly orders: OrdersFacade;
  private readonly api: HttpTestingController;

  constructor() {
    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideOrders(),
        provideNotifications(),
        { provide: OrderChanges, useValue: new FakeOrderChanges() },
        { provide: OrderSound, useValue: this.sound },
        provideHttpClientTesting(),
      ],
    });
    this.orders = TestBed.inject(OrdersFacade);
    this.api = TestBed.inject(HttpTestingController);
  }

  pollBrings(marketId: string, ...orders: Partial<ListedOrderView>[]): this {
    this.orders.load(marketId);
    this.api.expectOne(`/api/orders/today?market=${marketId}`).flush(orders.map(listedOrder));
    return this;
  }
}

describe('The order sound', () => {
  it('plays when a poll brings a new order to answer', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' });

    expect(heard.sound.timesPlayed()).toBe(1);
  });
});
