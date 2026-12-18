import { onTestFinished } from 'vitest';
import { EnvironmentProviders, makeEnvironmentProviders, PLATFORM_ID, Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StorefrontHost } from '../../core/storefront-host';
import { provideNgrx } from '../../core/ngrx.providers';

abstract class OrderFacade {
  abstract readonly followed: Signal<unknown>;
  abstract follow(address: { marketId: string; date: string; orderId: string }): void;
}

const provideOrder = (): EnvironmentProviders => makeEnvironmentProviders([]);

const ORDER_PAGE = { marketId: 'belleville', date: '2026-06-23', orderId: 'order-1' };

const AWAITING_ANSWER = {
  state: 'awaiting-answer',
  lines: [{ name: 'Bœuf bourguignon', quantity: 2, total: 2600 }],
  total: 2600,
};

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

  it('asks for the order at its page’s address and holds its answer', () => {
    visit();

    order.follow(ORDER_PAGE);
    answer(AWAITING_ANSWER);

    expect(order.followed()).toEqual(AWAITING_ANSWER);
  });
});
