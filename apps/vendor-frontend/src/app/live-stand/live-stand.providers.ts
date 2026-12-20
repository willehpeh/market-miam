import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { LiveStandEffects } from './live-stand.effects';

export function provideLiveStand(): EnvironmentProviders {
  return makeEnvironmentProviders([provideEffects(LiveStandEffects)]);
}
