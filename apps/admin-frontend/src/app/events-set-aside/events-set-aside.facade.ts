import { Signal } from '@angular/core';
import { EventSetAside } from './events-set-aside';

export abstract class EventsSetAsideFacade {
  abstract readonly events: Signal<EventSetAside[]>;
  abstract readonly acting: Signal<boolean>;

  abstract load(): void;
  abstract runAgain(event: EventSetAside): void;
  abstract dismiss(event: EventSetAside): void;
}
