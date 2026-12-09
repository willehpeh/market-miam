import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Route, Router } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { LegalIdentityFacade } from '../legal-identity/legal-identity.facade';

const chargingVat: CanActivateFn = () => {
  const legalIdentity = inject(LegalIdentityFacade);
  const dashboard = inject(Router).parseUrl('/dashboard');
  legalIdentity.load();
  return toObservable(legalIdentity.loading).pipe(
    filter(loading => !loading),
    take(1),
    map(() => legalIdentity.identity()?.vatRegime === 'franchise' ? dashboard : true),
  );
};

export const vatRatesRoutes: Route[] = [
  { path: '', canActivate: [chargingVat], loadComponent: () => import('./vat-rates-screen').then(m => m.VatRatesScreen) },
];
