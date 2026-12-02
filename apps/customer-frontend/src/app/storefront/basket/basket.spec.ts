import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNgrx } from '../../core/ngrx.providers';
import { StorefrontHost } from '../../core/storefront-host';
import { PublishedCustomerStorefront } from '../customer-storefront';
import { StorefrontFacade } from '../storefront.facade';
import { provideStorefront } from '../storefront.providers';
import { basketContract } from './basket.contract';
import { BasketFacade } from './basket.facade';
import { provideBasket } from './basket.providers';

function storeBasketFor(storefront: PublishedCustomerStorefront): BasketFacade {
  TestBed.configureTestingModule({
    providers: [
      provideNgrx(),
      provideStorefront(),
      provideBasket(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: StorefrontHost, useValue: { subdomain: 'acme', origin: 'https://acme.marketmiam.fr' } },
    ],
  });
  TestBed.inject(StorefrontFacade).load();
  TestBed.inject(HttpTestingController)
    .expectOne(({ url }) => url.endsWith('/api/public/storefront/acme'))
    .flush(storefront);
  return TestBed.inject(BasketFacade);
}

basketContract('the store', storeBasketFor);
