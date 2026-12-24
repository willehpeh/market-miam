import { Signal } from '@angular/core';
import { AlarmListing } from './alarms';

export abstract class AlarmsFacade {
  abstract readonly alarms: Signal<AlarmListing[]>;
  abstract readonly loading: Signal<boolean>;
  abstract readonly failed: Signal<boolean>;

  abstract load(): void;
}
