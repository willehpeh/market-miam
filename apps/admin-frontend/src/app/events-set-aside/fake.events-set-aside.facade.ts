import { signal } from '@angular/core';
import { Answers } from '../core/answers';
import { EventSetAside } from './events-set-aside';
import { EventsSetAsideFacade } from './events-set-aside.facade';

export class FakeEventsSetAsideFacade implements EventsSetAsideFacade {
  private readonly listed = signal<EventSetAside[]>([]);
  private readonly inFlight = signal(false);
  private readonly asking = signal(false);
  private readonly unreachable = signal(false);
  private readonly notDoneFor = signal<EventSetAside | null>(null);
  private actionsFail = false;
  private loadsFail = false;
  private readonly answers = new Answers();
  private readonly askedToRunAgain: EventSetAside[] = [];
  private readonly askedToDismiss: EventSetAside[] = [];
  private setAside: EventSetAside[] = [];

  readonly events = this.listed.asReadonly();
  readonly acting = this.inFlight.asReadonly();
  readonly loading = this.asking.asReadonly();
  readonly failed = this.unreachable.asReadonly();
  readonly actionFailed = this.notDoneFor.asReadonly();

  with(...events: EventSetAside[]): void {
    this.setAside = events;
  }

  answerLater(): void {
    this.answers.delay();
  }

  goUnreachable(): void {
    this.loadsFail = true;
  }

  failActions(): void {
    this.actionsFail = true;
  }

  load(): void {
    this.asking.set(true);
    this.unreachable.set(false);
    this.answers.give(() => {
      this.asking.set(false);
      this.unreachable.set(this.loadsFail);
      this.listed.set(this.loadsFail ? [] : this.setAside);
    });
  }

  runAgain(event: EventSetAside): void {
    this.askedToRunAgain.push(event);
    this.act(event);
  }

  dismiss(event: EventSetAside): void {
    this.askedToDismiss.push(event);
    this.act(event);
  }

  ranAgain(): EventSetAside[] {
    return [...this.askedToRunAgain];
  }

  dismissed(): EventSetAside[] {
    return [...this.askedToDismiss];
  }

  private act(event: EventSetAside): void {
    this.inFlight.set(true);
    this.notDoneFor.set(null);
    this.answers.give(() => {
      this.inFlight.set(false);
      this.notDoneFor.set(this.actionsFail ? event : null);
    });
  }
}
