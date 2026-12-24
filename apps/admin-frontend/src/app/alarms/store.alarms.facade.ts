import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { AlarmsFacade } from './alarms.facade';
import { alarmsFeature, LoadAlarms } from './alarms.state';

@Injectable()
export class StoreAlarmsFacade implements AlarmsFacade {
  private readonly store = inject(Store);

  readonly alarms = this.store.selectSignal(alarmsFeature.selectAlarms);
  readonly loading = this.store.selectSignal(alarmsFeature.selectLoading);
  readonly failed = this.store.selectSignal(alarmsFeature.selectFailed);

  load(): void {
    this.store.dispatch(LoadAlarms());
  }
}
