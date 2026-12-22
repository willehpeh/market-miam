import { onTestFinished, vi } from 'vitest';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { StorefrontHost } from '../../core/storefront-host';
import { provideNgrx } from '../../core/ngrx.providers';
import { OrderFacade } from './order.facade';
import { provideOrder } from './order.providers';

const ORDER_PAGE = { marketId: 'belleville', date: '2026-06-23', orderId: 'order-1' };

const AWAITING_ANSWER = {
  state: 'awaiting-answer',
  answerBy: '2026-06-23T10:52:00.000Z',
  minutesToAnswer: 7,
  lines: [{ name: 'Bœuf bourguignon', quantity: 2, total: 2600 }],
  total: 2600,
};

const ACCEPTED = { ...AWAITING_ANSWER, state: 'accepted' };

const isCancel = (url: string) => url.endsWith('/api/public/storefront/acme/orders/belleville/2026-06-23/order-1/cancel');

const isOrderRead = (url: string) => url.endsWith('/api/public/storefront/acme/orders/belleville/2026-06-23/order-1');

describe('Order', () => {
  let order: OrderFacade;
  let httpCtrl: HttpTestingController;

  function visit(platform = 'browser'): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: platform },
        provideNgrx(),
        provideOrder(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: StorefrontHost, useValue: { subdomain: 'acme', origin: 'https://acme.marketmiam.fr' } },
      ],
    });
    order = TestBed.inject(OrderFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  }

  const answer = (body: object): void => {
    httpCtrl.expectOne(({ url }) => isOrderRead(url)).flush(body);
  };

  const answerNotFound = (): void => {
    httpCtrl.expectOne(({ url }) => isOrderRead(url)).flush(null, { status: 404, statusText: 'Not Found' });
  };

  it('asks for the order at its page’s address and holds its answer', () => {
    visit();

    order.follow(ORDER_PAGE);
    answer(AWAITING_ANSWER);

    expect(order.followed()).toEqual(AWAITING_ANSWER);
  });

  it('forgets the order it held once it follows another, until that one answers', () => {
    visit();
    order.follow(ORDER_PAGE);
    answer({ ...AWAITING_ANSWER, state: 'paid', code: '123456' });

    order.follow({ ...ORDER_PAGE, orderId: 'order-2' });

    expect(order.followed()).toEqual({ state: 'not-yet-known' });
    httpCtrl.expectOne(({ url }) => url.endsWith('/orders/belleville/2026-06-23/order-2')).flush(AWAITING_ANSWER);
  });

  it.each<[string, object]>([
    ['awaits an answer', AWAITING_ANSWER],
    ['is paid', { ...AWAITING_ANSWER, state: 'paid', code: '123456' }],
  ])('asks again when the page comes back into view while the order %s', (_, held) => {
    visit();
    order.follow(ORDER_PAGE);
    answer(held);

    document.dispatchEvent(new Event('visibilitychange'));

    answer(held);
  });

  it.each<[string, () => void]>([
    ['30 seconds passing', () => vi.advanceTimersByTime(30_000)],
    ['the page coming back into view', () => document.dispatchEvent(new Event('visibilitychange'))],
  ])('asks no more once the page is left, on %s', (_, wake) => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    visit();
    order.follow(ORDER_PAGE);
    answer(AWAITING_ANSWER);

    order.leave();
    wake();

    httpCtrl.expectNone(({ url }) => isOrderRead(url));
  });

  describe('every 30 seconds', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it.each<[string, () => void]>([
      ['is not known yet', answerNotFound],
      ['awaits an answer', () => answer(AWAITING_ANSWER)],
      ['is accepted', () => answer(ACCEPTED)],
    ])('asks again while the order %s', (_, firstAnswer) => {
      visit();
      order.follow(ORDER_PAGE);
      firstAnswer();

      vi.advanceTimersByTime(30_000);

      answer(AWAITING_ANSWER);
    });

    it.each<[string, object]>([
      ['paid', { ...AWAITING_ANSWER, state: 'paid', code: '123456' }],
      ['collected', { ...AWAITING_ANSWER, state: 'collected' }],
      ['refused', { ...AWAITING_ANSWER, state: 'refused' }],
      ['not placed', { state: 'not-placed', reason: 'sold-out' }],
    ])('stops asking once the order is %s', (_, settled) => {
      visit();
      order.follow(ORDER_PAGE);
      answer(settled);

      vi.advanceTimersByTime(30_000);

      httpCtrl.expectNone(({ url }) => isOrderRead(url));
    });

    it.each<[string, () => void]>([
      ['a server error', () => httpCtrl.expectOne(({ url }) => isOrderRead(url)).flush(null, { status: 500, statusText: 'Server Error' })],
      ['a lost connection', () => httpCtrl.expectOne(({ url }) => isOrderRead(url)).error(new ProgressEvent('error'))],
    ])('keeps the order it holds after %s, and asks again 30 seconds later', (_, fail) => {
      visit();
      order.follow(ORDER_PAGE);
      answer(AWAITING_ANSWER);
      vi.advanceTimersByTime(30_000);
      fail();

      expect(order.followed()).toEqual(AWAITING_ANSWER);
      vi.advanceTimersByTime(30_000);
      answer(ACCEPTED);
    });

    it('gives an order still not known up after 2 minutes, holding it as not found, and stops asking', () => {
      visit();
      order.follow(ORDER_PAGE);
      answerNotFound();
      for (let ask = 0; ask < 4; ask++) {
        vi.advanceTimersByTime(30_000);
        answerNotFound();
      }

      expect(order.followed()).toEqual({ state: 'not-found' });
      vi.advanceTimersByTime(30_000);
      httpCtrl.expectNone(({ url }) => isOrderRead(url));
    });
  });

  describe('cancelling', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const cancel = (): void => order.cancel();

    it('cancels the order it follows, holds it cancelled with its lines, and asks no more', () => {
      visit();
      order.follow(ORDER_PAGE);
      answer(AWAITING_ANSWER);

      cancel();
      httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCancel(url)).flush(null, { status: 204, statusText: 'No Content' });

      expect(order.followed()).toEqual({ ...AWAITING_ANSWER, state: 'cancelled' });
      vi.advanceTimersByTime(30_000);
      httpCtrl.expectNone(({ url }) => isOrderRead(url));
    });

    it('holds the cancel as sending until the api answers', () => {
      visit();
      order.follow(ORDER_PAGE);
      answer(AWAITING_ANSWER);

      cancel();

      expect(order.cancellation()).toBe('sending');
      httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCancel(url)).flush(null, { status: 204, statusText: 'No Content' });
    });

    it('asks for the order again at once when the cancel comes too late, holding its answer and the cancel as too late', () => {
      visit();
      order.follow(ORDER_PAGE);
      answer(AWAITING_ANSWER);
      cancel();

      httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCancel(url)).flush(null, { status: 409, statusText: 'Conflict' });
      answer(ACCEPTED);

      expect(order.followed()).toEqual(ACCEPTED);
      expect(order.cancellation()).toBe('too-late');
    });

    it.each<[string, (request: TestRequest) => void]>([
      ['a lost connection', (request) => request.error(new ProgressEvent('error'))],
      ['a server error', (request) => request.flush(null, { status: 500, statusText: 'Server Error' })],
      ['too many attempts', (request) => request.flush(null, { status: 429, statusText: 'Too Many Requests' })],
    ])('keeps the order it holds and the cancel as not sent after %s', (_, fail) => {
      visit();
      order.follow(ORDER_PAGE);
      answer(AWAITING_ANSWER);
      cancel();

      fail(httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCancel(url)));

      expect(order.followed()).toEqual(AWAITING_ANSWER);
      expect(order.cancellation()).toBe('not-sent');
    });

    it('forgets a cancel that was not sent once it cancels again', () => {
      visit();
      order.follow(ORDER_PAGE);
      answer(AWAITING_ANSWER);
      cancel();
      httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCancel(url)).error(new ProgressEvent('error'));

      cancel();

      expect(order.cancellation()).toBe('sending');
      httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCancel(url)).flush(null, { status: 204, statusText: 'No Content' });
    });

    it('forgets a cancel that came too late once it follows another order', () => {
      visit();
      order.follow(ORDER_PAGE);
      answer(AWAITING_ANSWER);
      cancel();
      httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCancel(url)).flush(null, { status: 409, statusText: 'Conflict' });
      answer(ACCEPTED);

      order.follow({ ...ORDER_PAGE, orderId: 'order-2' });

      expect(order.cancellation()).toBe('idle');
      httpCtrl.expectOne(({ url }) => url.endsWith('/orders/belleville/2026-06-23/order-2')).flush(AWAITING_ANSWER);
    });
  });
});
