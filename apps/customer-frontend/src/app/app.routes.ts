import { Route } from '@angular/router';
import { CartePage } from './storefront/carte/carte-page';
import { CgvPage } from './storefront/cgv/cgv-page';
import { StorefrontLayout } from './storefront/layout/storefront-layout';
import { MentionsLegalesPage } from './storefront/mentions-legales/mentions-legales-page';
import { StorefrontPage } from './storefront/storefront-page';

export const appRoutes: Route[] = [
  {
    path: '',
    component: StorefrontLayout,
    children: [
      {
        path: '',
        component: StorefrontPage,
        children: [
          {
            path: 'panier',
            loadComponent: () => import('./storefront/basket/basket-sheet').then((sheet) => sheet.BasketSheet),
            data: { indexed: false },
          },
        ],
      },
      { path: 'carte', component: CartePage },
      { path: 'mentions-legales', component: MentionsLegalesPage },
      { path: 'conditions-generales-de-vente', component: CgvPage },
      {
        path: 'commande/:marketId/:date/:orderId',
        loadComponent: () => import('./storefront/order/order-page').then((page) => page.OrderPage),
        data: { indexed: false },
      },
    ],
  },
];
