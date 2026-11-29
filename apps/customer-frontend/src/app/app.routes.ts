import { Route } from '@angular/router';
import { CartePage } from './storefront/carte/carte-page';
import { MentionsLegalesPage } from './storefront/mentions-legales/mentions-legales-page';
import { StorefrontPage } from './storefront/storefront-page';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', component: StorefrontPage },
  { path: 'carte', component: CartePage },
  { path: 'mentions-legales', component: MentionsLegalesPage },
];
