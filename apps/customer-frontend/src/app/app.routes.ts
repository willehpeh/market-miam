import { Route } from '@angular/router';
import { BasketPage } from './storefront/basket/basket-page';
import { CartePage } from './storefront/carte/carte-page';
import { StorefrontLayout } from './storefront/layout/storefront-layout';
import { MentionsLegalesPage } from './storefront/mentions-legales/mentions-legales-page';
import { StorefrontPage } from './storefront/storefront-page';

export const appRoutes: Route[] = [
  {
    path: '',
    component: StorefrontLayout,
    children: [
      { path: '', pathMatch: 'full', component: StorefrontPage },
      { path: 'carte', component: CartePage },
      { path: 'mentions-legales', component: MentionsLegalesPage },
      { path: 'panier', component: BasketPage, data: { indexed: false } },
    ],
  },
];
