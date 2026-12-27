import { signal } from '@angular/core';
import { EventSetAside } from './events-set-aside';
import { EventsSetAsideFacade } from './events-set-aside.facade';

export class FakeEventsSetAsideFacade implements EventsSetAsideFacade {
  private readonly listed = signal<EventSetAside[]>([]);
  private setAside: EventSetAside[] = [];

  readonly events = this.listed.asReadonly();

  with(...events: EventSetAside[]): void {
    this.setAside = events;
  }

  load(): void {
    this.listed.set(this.setAside);
  }
}
