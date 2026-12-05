import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNgrx } from '../../core/ngrx.providers';
import { StorefrontHost } from '../../core/storefront-host';
import { PublishedCustomerStorefront } from '../customer-storefront';
import { provideOrdering } from '../ordering/ordering.providers';
import { provideStorefront } from '../storefront.providers';
import { basketContract, BasketUnderTest } from './basket.contract';
import { BasketFacade } from './basket.facade';
import { provideBasket } from './basket.providers';

const isStorefrontFetch = (url: string) => url.endsWith('/api/public/storefront/acme');
const isOrderingRead = (url: string) => url.endsWith('/api/public/storefront/acme/ordering');

function storeBasketFor(storefront: PublishedCustomerStorefront): BasketUnderTest {
  TestBed.configureTestingModule({
    providers: [
      provideNgrx(),
      provideStorefront(),
      provideOrdering(),
      provideBasket(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: StorefrontHost, useValue: { subdomain: 'acme', origin: 'https://acme.marketmiam.fr' } },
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
