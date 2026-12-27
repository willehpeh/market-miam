import { Signal } from '@angular/core';
import { EventSetAside } from './events-set-aside';

export abstract class EventsSetAsideFacade {
  abstract readonly events: Signal<EventSetAside[]>;

  abstract load(): void;
}
