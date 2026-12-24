import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideState } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { Alarms } from './alarms';
import { AlarmsEffects } from './alarms.effects';
import { AlarmsFacade } from './alarms.facade';
import { alarmsFeature } from './alarms.state';
import { HttpAlarms } from './http.alarms';
import { StoreAlarmsFacade } from './store.alarms.facade';

export function provideAlarms(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: Alarms, useClass: HttpAlarms },
    provideState(alarmsFeature),
    provideEffects(AlarmsEffects),
    { provide: AlarmsFacade, useClass: StoreAlarmsFacade },
  ]);
}
