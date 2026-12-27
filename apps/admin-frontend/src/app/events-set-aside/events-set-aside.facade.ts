import { Signal } from '@angular/core';
import { EventSetAside } from './events-set-aside';

export abstract class EventsSetAsideFacade {
  abstract readonly events: Signal<EventSetAside[]>;
  abstract readonly loading: Signal<boolean>;
  abstract readonly failed: Signal<boolean>;
  abstract readonly acting: Signal<boolean>;
  abstract readonly actionFailed: Signal<EventSetAside | null>;

  abstract load(): void;
  abstract runAgain(event: EventSetAside): void;
  abstract dismiss(event: EventSetAside): void;
}
