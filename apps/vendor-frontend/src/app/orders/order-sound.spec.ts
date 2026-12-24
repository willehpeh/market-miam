import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OrdersFacade } from './orders.facade';
import { provideOrders } from './orders.providers';
import { ListedOrderView } from './listed-order';
import { listedOrder } from './listed-order.builder';
import { OrderChanges } from './order-changes';
import { FakeOrderChanges } from './fake.order-changes';
import { OrderSound } from './order-sound';
import { FakeOrderSound } from './fake.order-sound';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { CodeSound } from './code-sound';
import { FakeCodeSound } from './fake.code-sound';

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
        { provide: CodeSound, useValue: new FakeCodeSound() },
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

  vendorAccepts(marketId: string, orderId: string): this {
    this.orders.accept(marketId, orderId);
    return this;
  }

  vendorTakesBack(orderId: string): this {
    this.orders.takeBack(orderId);
    return this;
  }

  answerCannotBeSent(marketId: string, orderId: string): this {
    vi.advanceTimersByTime(5_000);
    this.api.expectOne(`/api/orders/today/${marketId}/${orderId}/accept`).error(new ProgressEvent('error'));
    return this;
  }
}

describe('The order sound', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('plays when a poll brings a new order to answer', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' });

    expect(heard.sound.timesPlayed()).toBe(1);
  });

  it('plays nothing for a poll that brings no order to answer', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1', state: 'paid' });

    expect(heard.sound.timesPlayed()).toBe(0);
  });

  it('plays nothing more when the next poll brings the same order', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' }).pollBrings('market-1', { orderId: 'order-1' });

    expect(heard.sound.timesPlayed()).toBe(1);
  });

  it('plays again 30 seconds after the last sound while an order awaits an answer', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' });

    vi.advanceTimersByTime(29_999);
    const beforeTheRepeat = heard.sound.timesPlayed();
    vi.advanceTimersByTime(1);

    expect([beforeTheRepeat, heard.sound.timesPlayed()]).toEqual([1, 2]);
  });

  it('stops once no order awaits an answer', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' }).pollBrings('market-1', { orderId: 'order-1', state: 'accepted' });

    vi.advanceTimersByTime(30_000);

    expect(heard.sound.timesPlayed()).toBe(1);
  });

  it('plays at once for another new order, and counts its 30 seconds from there', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' });
    vi.advanceTimersByTime(20_000);

    heard.pollBrings('market-1', { orderId: 'order-1' }, { orderId: 'order-2' });
    const onTheNewOrder = heard.sound.timesPlayed();
    vi.advanceTimersByTime(29_999);

    expect([onTheNewOrder, heard.sound.timesPlayed()]).toEqual([2, 2]);
  });

  it('keeps its count when one order is answered while another awaits', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' }, { orderId: 'order-2' });
    vi.advanceTimersByTime(20_000);

    heard.pollBrings('market-1', { orderId: 'order-1', state: 'accepted' }, { orderId: 'order-2' });
    const onTheAnswer = heard.sound.timesPlayed();
    vi.advanceTimersByTime(10_000);

    expect([onTheAnswer, heard.sound.timesPlayed()]).toEqual([1, 2]);
  });

  it('plays for an order to answer at another of today’s markets', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' }).pollBrings('market-2', { orderId: 'order-2' });

    expect(heard.sound.timesPlayed()).toBe(2);
  });

  it('counts an order whose answer is not sent yet as answered', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' });
    vi.advanceTimersByTime(27_000);

    heard.vendorAccepts('market-1', 'order-1');
    vi.advanceTimersByTime(3_000);

    expect(heard.sound.timesPlayed()).toBe(1);
  });

  it('plays for an order awaiting again once its unsent answer is taken back', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' }).vendorAccepts('market-1', 'order-1');

    heard.vendorTakesBack('order-1');

    expect(heard.sound.timesPlayed()).toBe(2);
  });

  it('plays for an order awaiting again once its answer could not be sent', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' }).vendorAccepts('market-1', 'order-1');

    heard.answerCannotBeSent('market-1', 'order-1');

    expect(heard.sound.timesPlayed()).toBe(2);
  });

  it('plays nothing when the customer cancels', () => {
    const heard = new OrdersHeard().pollBrings('market-1', { orderId: 'order-1' });

    heard.pollBrings('market-1', { orderId: 'order-1', state: 'cancelled' });
    vi.advanceTimersByTime(30_000);

    expect(heard.sound.timesPlayed()).toBe(1);
  });

  it('plays nothing while muted', () => {
    const heard = new OrdersHeard();
    heard.sound.mute();

    heard.pollBrings('market-1', { orderId: 'order-1' });
    vi.advanceTimersByTime(30_000);

    expect(heard.sound.timesPlayed()).toBe(0);
  });
});
