import { Route } from '@angular/router';
import { CartePage } from './storefront/carte/carte-page';
import { CgvPage } from './storefront/cgv/cgv-page';
import { StorefrontLayout } from './storefront/layout/storefront-layout';
import { MentionsLegalesPage } from './storefront/mentions-legales/mentions-legales-page';
import { HowItWorksPage } from './storefront/ordering/how-it-works-page';
import { PrivacyPolicyPage } from './storefront/privacy-policy/privacy-policy-page';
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
            data: { indexed: false, title: 'Votre panier' },
          },
        ],
      },
      { path: 'carte', component: CartePage, data: { title: 'La carte' } },
      { path: 'mentions-legales', component: MentionsLegalesPage, data: { indexed: false, title: 'Mentions légales' } },
      { path: 'conditions-generales-de-vente', component: CgvPage, data: { indexed: false, title: 'Conditions générales de vente' } },
      { path: 'confidentialite', component: PrivacyPolicyPage, data: { indexed: false, title: 'Confidentialité' } },
      { path: 'comment-ca-marche', component: HowItWorksPage, data: { indexed: false, title: 'Comment ça marche' } },
      {
        path: 'commande/:marketId/:date/:orderId',
        loadComponent: () => import('./storefront/order/order-page').then((page) => page.OrderPage),
        data: { indexed: false, title: 'Votre commande' },
      },
    ],
  },
];
