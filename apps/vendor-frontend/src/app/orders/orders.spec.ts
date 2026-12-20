import { TestBed } from '@angular/core/testing';
import { provideState, provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ordersContract } from './orders.contract';
import { OrdersFacade } from './orders.facade';
import { provideOrders } from './orders.providers';
import { listedOrder } from './listed-order.builder';
import { OrderChanges } from './order-changes';
import { FakeOrderChanges } from './fake.order-changes';
import { marketDayFeature } from '../market-days/store/market-day.state';
import { CodeAnswer } from './code-entry';
import { paymentAccountFeature } from '../payment-account/payment-account.state';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { NotificationsFacade } from '../core/notifications/notifications.facade';

class TodaysOrdersOverHttp {
  readonly orders: OrdersFacade;
  private readonly api: HttpTestingController;

  constructor() {
    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideState(marketDayFeature),
        provideState(paymentAccountFeature),
        provideOrders(),
        provideNotifications(),
        { provide: OrderChanges, useValue: new FakeOrderChanges() },
        provideHttpClientTesting(),
      ],
    });
    this.orders = TestBed.inject(OrdersFacade);
    this.api = TestBed.inject(HttpTestingController);
  }

  requestFor(marketId: string): TestRequest {
    return this.api.expectOne(`/api/orders/today?market=${marketId}`);
  }

  postTo(marketId: string, orderId: string): TestRequest {
    return this.api.expectOne((request) => request.method === 'POST' && request.url.startsWith(`/api/orders/today/${marketId}/${orderId}/`));
  }

  readsOf(marketId: string): number {
    return this.api.match(`/api/orders/today?market=${marketId}`).length;
  }

  codeEntered(marketId: string): TestRequest {
    return this.api.expectOne(`/api/orders/today/${marketId}/enter-code`);
  }

  codesSent(): { url: string; body: unknown }[] {
    return this.api.match((request) => request.url.endsWith('/enter-code')).map((sent) => ({ url: sent.request.url, body: sent.request.body }));
  }

  pauseRequestFor(marketId: string): TestRequest {
    return this.api.expectOne({ method: 'GET', url: `/api/orders/today/${marketId}/pause` });
  }

  pauseSentFor(marketId: string): TestRequest {
    return this.api.expectOne({ method: 'POST', url: `/api/orders/today/${marketId}/pause` });
  }

  resumptionSentFor(marketId: string): TestRequest {
    return this.api.expectOne({ method: 'POST', url: `/api/orders/today/${marketId}/resume` });
  }

  pauseReadsOf(marketId: string): number {
    return this.api.match({ method: 'GET', url: `/api/orders/today/${marketId}/pause` }).length;
  }

  postsSent(): string[] {
    return this.api.match((request) => request.method === 'POST').map((sent) => sent.request.url);
  }
}

ordersContract('the store', () => {
  const http = new TodaysOrdersOverHttp();
  const answers = new Map<string, CodeAnswer>();
  let codes: 'answered' | 'limited' | 'unreachable' = 'answered';
  return {
    orders: http.orders,
    loadAnswered: (marketId, answer) => {
      http.orders.load(marketId);
      http.requestFor(marketId).flush(answer);
    },
    loadFailed: (marketId) => {
      http.orders.load(marketId);
      http.requestFor(marketId).flush(null, { status: 500, statusText: 'Server Error' });
    },
    answerTaken: (marketId, orderId) => {
      vi.advanceTimersByTime(5000);
      http.postTo(marketId, orderId).flush(null, { status: 204, statusText: 'No Content' });
    },
    answerRefused: (marketId, orderId, refused) => {
      vi.advanceTimersByTime(5000);
      http.postTo(marketId, orderId).flush({ refused }, { status: 409, statusText: 'Conflict' });
    },
    answerFailed: (marketId, orderId) => {
      vi.advanceTimersByTime(5000);
      http.postTo(marketId, orderId).flush(null, { status: 503, statusText: 'Service Unavailable' });
    },
    handOverFailed: (marketId, orderId) => {
      http.postTo(marketId, orderId).flush(null, { status: 503, statusText: 'Service Unavailable' });
    },
    answeringCode: (code, answer) => answers.set(code, answer),
    limitingCodes: () => (codes = 'limited'),
    codesUnreachable: () => (codes = 'unreachable'),
    codeAnswered: (marketId) => {
      const entry = http.codeEntered(marketId);
      if (codes === 'limited') {
        entry.flush(null, { status: 429, statusText: 'Too Many Requests' });
      } else if (codes === 'unreachable') {
        entry.flush(null, { status: 503, statusText: 'Service Unavailable' });
      } else {
        entry.flush(answers.get(entry.request.body.code) ?? { outcome: 'unmatched' });
      }
    },
    pauseRead: (marketId, pause) => {
      http.orders.load(marketId);
      http.pauseRequestFor(marketId).flush(pause);
    },
    pauseReadFailed: (marketId) => {
      http.orders.load(marketId);
      http.pauseRequestFor(marketId).flush(null, { status: 500, statusText: 'Server Error' });
    },
  };
});

describe('Today’s orders, read over HTTP', () => {
  it('lets a slow read land though it is asked for again meanwhile', () => {
    const http = new TodaysOrdersOverHttp();
    http.orders.load('market-1');
    const slow = http.requestFor('market-1');

    http.orders.load('market-1');

    expect(slow.cancelled).toBe(false);
    slow.flush([listedOrder()]);
    expect(http.orders.today('market-1')()).toEqual([listedOrder()]);
  });

  it('holds each order with the name its customer gave, as the api answers it', () => {
    const http = new TodaysOrdersOverHttp();
    http.orders.load('market-1');

    http.requestFor('market-1').flush([listedOrder({ customerName: 'Marie' })]);

    expect(http.orders.today('market-1')()).toEqual([listedOrder({ customerName: 'Marie' })]);
  });
});

describe('The pause of online orders, over HTTP', () => {
  it('reads the pause beside today’s orders on load', () => {
    const http = new TodaysOrdersOverHttp();

    http.orders.load('market-1');

    expect(http.pauseReadsOf('market-1')).toBe(1);
  });

  it('posts a pause’s minutes, then reads the pause again', () => {
    const http = new TodaysOrdersOverHttp();

    http.orders.pauseOnlineOrders('market-1', 20);

    const sent = http.pauseSentFor('market-1');
    expect(sent.request.body).toEqual({ minutes: 20 });
    sent.flush(null);
    http.pauseRequestFor('market-1').flush({ kind: 'timed', until: '2026-08-15T10:10:00.000Z' });
    expect(http.orders.onlineOrdersPause('market-1')()).toEqual({ kind: 'timed', until: '2026-08-15T10:10:00.000Z' });
  });

  it('posts no minutes for a pause until resumed', () => {
    const http = new TodaysOrdersOverHttp();

    http.orders.pauseOnlineOrders('market-1');

    expect(JSON.parse(JSON.stringify(http.pauseSentFor('market-1').request.body))).toEqual({});
  });

  it('posts a resumption, then reads the pause again', () => {
    const http = new TodaysOrdersOverHttp();

    http.orders.resumeOnlineOrders('market-1');

    http.resumptionSentFor('market-1').flush(null);
    expect(http.pauseReadsOf('market-1')).toBe(1);
  });

  it.each<[string, (http: TodaysOrdersOverHttp) => TestRequest]>([
    ['pause', (http) => (http.orders.pauseOnlineOrders('market-1', 15), http.pauseSentFor('market-1'))],
    ['resumption', (http) => (http.orders.resumeOnlineOrders('market-1'), http.resumptionSentFor('market-1'))],
  ])('says so in the error notice when a %s fails', (_, send) => {
    const http = new TodaysOrdersOverHttp();

    send(http).flush(null, { status: 500, statusText: 'Server Error' });

    expect(TestBed.inject(NotificationsFacade).message()).toBeTruthy();
  });
});

describe('The vendor’s answers, sent over HTTP', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends an accept once it has been held 5 seconds', () => {
    const http = new TodaysOrdersOverHttp();
    http.orders.accept('market-1', 'order-1');

    vi.advanceTimersByTime(4999);
    expect(http.postsSent()).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(http.postsSent()).toEqual(['/api/orders/today/market-1/order-1/accept']);
  });

  it('sends a refuse once it has been held 5 seconds', () => {
    const http = new TodaysOrdersOverHttp();
    http.orders.refuse('market-1', 'order-1');

    vi.advanceTimersByTime(4999);
    expect(http.postsSent()).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(http.postsSent()).toEqual(['/api/orders/today/market-1/order-1/refuse']);
  });

  it('sends nothing for an answer taken back within 5 seconds', () => {
    const http = new TodaysOrdersOverHttp();
    http.orders.accept('market-1', 'order-1');
    vi.advanceTimersByTime(4999);

    http.orders.takeBack('order-1');
    vi.advanceTimersByTime(1);

    expect(http.postsSent()).toEqual([]);
  });
});

describe('The vendor’s hand-overs, sent over HTTP', () => {
  it('sends a hand-over without the code at once', () => {
    const http = new TodaysOrdersOverHttp();

    http.orders.handOverWithoutCode('market-1', 'order-1');

    expect(http.postsSent()).toEqual(['/api/orders/today/market-1/order-1/hand-over-without-code']);
  });
});

describe('Codes entered, sent over HTTP', () => {
  it('posts a code entered to the market’s today', () => {
    const http = new TodaysOrdersOverHttp();

    http.orders.enterCode('market-1', '123456');

    expect(http.codesSent()).toEqual([{ url: '/api/orders/today/market-1/enter-code', body: { code: '123456' } }]);
  });

  it('reads the market’s orders again once a code hands one over', () => {
    const http = new TodaysOrdersOverHttp();
    http.orders.enterCode('market-1', '123456');

    http.codeEntered('market-1').flush({ outcome: 'collected', order: { number: 12, lines: [] } });

    expect(http.readsOf('market-1')).toBe(1);
  });
});
