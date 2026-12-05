import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNgrx } from '../../core/ngrx.providers';
import { StorefrontHost } from '../../core/storefront-host';
import { PublishedCustomerStorefront } from '../customer-storefront';
import { provideOrdering } from '../ordering/ordering.providers';
import { provideStorefront } from '../storefront.providers';
import { OrderingFacade } from '../ordering/ordering.facade';
import { basketContract, BasketUnderTest, CHEZ_MARIE_LIVE_AT_BELLEVILLE, withoutBourguignon } from './basket.contract';
import { BasketFacade } from './basket.facade';
import { provideBasket } from './basket.providers';
import { FakeKeptBasket } from './fake.kept-basket';
import { KeptBasket } from './kept-basket';

const isStorefrontFetch = (url: string) => url.endsWith('/api/public/storefront/acme');
const isOrderingRead = (url: string) => url.endsWith('/api/public/storefront/acme/ordering');

function storeBasketFor(storefront: PublishedCustomerStorefront, kept = new FakeKeptBasket()): BasketUnderTest {
  TestBed.configureTestingModule({
    providers: [
      provideNgrx(),
      provideStorefront(),
      provideOrdering(),
      provideBasket(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: StorefrontHost, useValue: { subdomain: 'acme', origin: 'https://acme.marketmiam.fr' } },
      { provide: KeptBasket, useValue: kept },
    ],
  });
  const api = TestBed.inject(HttpTestingController);
  api.expectOne(({ url }) => isStorefrontFetch(url)).flush(storefront);
  api.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });
  return {
    basket: TestBed.inject(BasketFacade),
    ordersStop: () => {
      document.dispatchEvent(new Event('visibilitychange'));
      api
        .expectOne(({ url }) => isStorefrontFetch(url))
        .flush({ ...storefront, upcomingMarkets: storefront.upcomingMarkets.map((market) => ({ ...market, inProgress: false })) });
    },
    menuChangesTo: (changed) => {
      document.dispatchEvent(new Event('visibilitychange'));
      api.expectOne(({ url }) => isStorefrontFetch(url)).flush(changed);
    },
  };
}

basketContract('the store', storeBasketFor);

describe('The store basket', () => {
  it('brings back the lines kept in the tab', () => {
    const kept = new FakeKeptBasket([{ itemId: 'bourguignon', quantity: 2 }]);

    const { basket } = storeBasketFor(CHEZ_MARIE_LIVE_AT_BELLEVILLE, kept);

    expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([['Bœuf bourguignon', 2]]);
  });

  it('keeps its lines in the tab as they change', () => {
    const kept = new FakeKeptBasket();
    const { basket } = storeBasketFor(CHEZ_MARIE_LIVE_AT_BELLEVILLE, kept);

    basket.add({ itemId: 'bourguignon', quantity: 2 });

    expect(kept.lines()).toEqual([{ itemId: 'bourguignon', quantity: 2 }]);
  });

  it('no longer says a line was taken out once Commander is pressed', () => {
    const { basket, menuChangesTo } = storeBasketFor(CHEZ_MARIE_LIVE_AT_BELLEVILLE);
    basket.add({ itemId: 'bourguignon', quantity: 2 });
    basket.add({ itemId: 'tatin', quantity: 1 });
    menuChangesTo(withoutBourguignon(CHEZ_MARIE_LIVE_AT_BELLEVILLE));

    TestBed.inject(OrderingFacade).checkOut();

    expect(basket.withdrawn()).toBe(false);
  });
});
