import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideState } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { EventsSetAside } from './events-set-aside';
import { EventsSetAsideEffects } from './events-set-aside.effects';
import { EventsSetAsideFacade } from './events-set-aside.facade';
import { eventsSetAsideFeature } from './events-set-aside.state';
import { HttpEventsSetAside } from './http.events-set-aside';
import { StoreEventsSetAsideFacade } from './store.events-set-aside.facade';

export function provideEventsSetAside(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: EventsSetAside, useClass: HttpEventsSetAside },
    provideState(eventsSetAsideFeature),
    provideEffects(EventsSetAsideEffects),
    { provide: EventsSetAsideFacade, useClass: StoreEventsSetAsideFacade },
  ]);
}
