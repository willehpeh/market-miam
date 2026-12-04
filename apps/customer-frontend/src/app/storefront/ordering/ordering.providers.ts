import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { BrowserLocation } from '../../core/browser-location';
import { DocumentLocation } from '../../core/document-location';
import { provideState } from '@ngrx/store';
import { HttpOrdering } from './http.ordering';
import { Ordering } from './ordering';
import { OrderingEffects } from './ordering.effects';
import { OrderingFacade } from './ordering.facade';
import { orderingFeature } from './ordering.state';
import { StoreOrderingFacade } from './store.ordering.facade';

export function provideOrdering(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: Ordering, useClass: HttpOrdering },
    { provide: BrowserLocation, useClass: DocumentLocation },
    provideState(orderingFeature),
    provideEffects(OrderingEffects),
    { provide: OrderingFacade, useClass: StoreOrderingFacade },
  ]);
}
