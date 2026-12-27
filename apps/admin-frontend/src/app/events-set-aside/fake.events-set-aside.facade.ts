import { signal } from '@angular/core';
import { Answers } from '../core/answers';
import { EventSetAside } from './events-set-aside';
import { EventsSetAsideFacade } from './events-set-aside.facade';

export class FakeEventsSetAsideFacade implements EventsSetAsideFacade {
  private readonly listed = signal<EventSetAside[]>([]);
  private readonly inFlight = signal(false);
  private readonly answers = new Answers();
  private readonly askedToRunAgain: EventSetAside[] = [];
  private readonly askedToDismiss: EventSetAside[] = [];
  private setAside: EventSetAside[] = [];

  readonly events = this.listed.asReadonly();
  readonly acting = this.inFlight.asReadonly();

  with(...events: EventSetAside[]): void {
    this.setAside = events;
  }

  answerLater(): void {
    this.answers.delay();
  }

  load(): void {
    this.listed.set(this.setAside);
  }

  runAgain(event: EventSetAside): void {
    this.askedToRunAgain.push(event);
    this.act();
  }

  dismiss(event: EventSetAside): void {
    this.askedToDismiss.push(event);
    this.act();
  }

  ranAgain(): EventSetAside[] {
    return [...this.askedToRunAgain];
  }

  dismissed(): EventSetAside[] {
    return [...this.askedToDismiss];
  }

  private act(): void {
    this.inFlight.set(true);
    this.answers.give(() => this.inFlight.set(false));
  }
}
