import { Injectable, signal } from '@angular/core';
import { Answers } from '../core/answers';
import { AlarmListing } from './alarms';
import { AlarmsFacade } from './alarms.facade';

@Injectable()
export class FakeAlarmsFacade implements AlarmsFacade {
  private readonly listed = signal<AlarmListing[]>([]);
  private readonly asking = signal(false);
  private readonly unreachable = signal(false);
  private readonly answers = new Answers();
  private raised: AlarmListing[] = [];
  private outcome = (): void => {
    this.asking.set(false);
    this.listed.set(this.raised);
  };

  readonly alarms = this.listed.asReadonly();
  readonly loading = this.asking.asReadonly();
  readonly failed = this.unreachable.asReadonly();

  with(...alarms: AlarmListing[]): void {
    this.raised = alarms;
  }

  goUnreachable(): void {
    this.outcome = () => {
      this.asking.set(false);
      this.unreachable.set(true);
    };
  }

  answerLater(): void {
    this.answers.delay();
  }

  load(): void {
    this.asking.set(true);
    this.unreachable.set(false);
    this.answers.give(() => this.outcome());
  }
}
