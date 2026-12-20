import { Route } from '@angular/router';
import { authenticated } from './core/auth/authenticated.guard';
import { catalogueRoutes } from './catalogue/catalogue.routes';
import { marketsRoutes } from './markets/markets.routes';
import { vatRatesRoutes } from './vat-rates/vat-rates.routes';
import { marketDaysRoutes } from './market-days/market-days.routes';
import { liveStandRoutes } from './live-stand/live-stand.routes';

export const appRoutes: Route[] = [
  {
    path: 'onboarding',
    canActivateChild: [authenticated],
    children: [{ path: '', loadComponent: () => import('./onboarding/welcome').then(m => m.Welcome) }],
  },
  {
    path: 'dashboard',
    canActivateChild: [authenticated],
    children: [
      { path: '', loadComponent: () => import('./dashboard/dashboard').then(m => m.Dashboard) },
      {
        path: 'information',
        loadComponent: () => import('./storefront/storefront-form').then(m => m.StorefrontForm),
      },
      {
        path: 'legal-identity',
        loadComponent: () => import('./legal-identity/legal-identity-form').then(m => m.LegalIdentityForm),
      },
      {
        path: 'vat-rates',
        children: vatRatesRoutes,
      },
      {
        path: 'stripe',
        loadComponent: () => import('./payment-account/connect-stripe-screen').then(m => m.ConnectStripeScreen),
      },
      {
        path: 'stripe/suite',
        loadComponent: () => import('./payment-account/back-to-stripe-screen').then(m => m.BackToStripeScreen),
      },
      {
        path: 'qr-code',
        loadComponent: () => import('./qr-code/qr-code-screen').then(m => m.QrCodeScreen),
      },
      {
        path: 'catalogue',
        children: catalogueRoutes,
      },
      {
        path: 'market/:marketId/:date',
        children: [...marketDaysRoutes, ...liveStandRoutes],
      },
      {
        path: 'market-prices/:marketId',
        loadComponent: () => import('./market-prices/price-editor').then(m => m.PriceEditor),
      },
      {
        path: 'markets',
        children: marketsRoutes,
      },
    ],
  },
  { path: '', loadComponent: () => import('./landing/landing').then(m => m.Landing) },
];
