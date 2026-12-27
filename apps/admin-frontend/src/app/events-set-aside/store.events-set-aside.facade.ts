import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { EventSetAside } from './events-set-aside';
import { EventsSetAsideFacade } from './events-set-aside.facade';
import { DismissEvent, eventsSetAsideFeature, LoadEventsSetAside, RunEventAgain } from './events-set-aside.state';

@Injectable()
export class StoreEventsSetAsideFacade implements EventsSetAsideFacade {
  private readonly store = inject(Store);

  readonly events = this.store.selectSignal(eventsSetAsideFeature.selectEvents);
  readonly loading = this.store.selectSignal(eventsSetAsideFeature.selectLoading);
  readonly failed = this.store.selectSignal(eventsSetAsideFeature.selectFailed);
  readonly acting = this.store.selectSignal(eventsSetAsideFeature.selectActing);
  readonly actionFailed = this.store.selectSignal(eventsSetAsideFeature.selectActionFailed);

  load(): void {
    this.store.dispatch(LoadEventsSetAside());
  }

  runAgain(event: EventSetAside): void {
    this.store.dispatch(RunEventAgain({ event }));
  }

  dismiss(event: EventSetAside): void {
    this.store.dispatch(DismissEvent({ event }));
  }
}
