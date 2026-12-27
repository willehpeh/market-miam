import { Signal, signal } from '@angular/core';

export interface EventSetAside {
  processor: string;
  position: number;
  tries: number;
  setAsideAt: string;
  error: { type: string; code?: string };
  eventType: string;
  vendorId?: string;
}

export abstract class EventsSetAsideFacade {
  abstract readonly events: Signal<EventSetAside[]>;

  abstract load(): void;
}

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
