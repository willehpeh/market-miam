import { Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { FailureStreaks } from './failure-streaks';
import { exhaustMap, merge, Observable, Subject, switchMap, takeUntil } from 'rxjs';
import { Cadence } from './cadence';

export interface LeftUndone {
  subject: string;
  failure: unknown;
}

export interface SweepStatus {
  state: 'well' | 'failing';
}

export class Sweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly stopped = new Subject<void>();
  private readonly failedPasses = new Subject<void>();
  private readonly logger: Logger;
  private readonly failures = new FailureStreaks();

  constructor(
    name: string,
    private readonly cadence: Cadence,
    private readonly ticks: Observable<unknown>,
    private readonly work: () => Promise<LeftUndone[]>,
  ) {
    this.logger = new Logger(name);
  }

  onApplicationBootstrap(): void {
    const retries = this.failedPasses.pipe(switchMap(() => this.cadence.retryAfterAFailedPass()));
    merge(this.ticks, retries)
      .pipe(
        exhaustMap(() => this.pass()),
        takeUntil(this.stopped),
      )
      .subscribe();
  }

  onApplicationShutdown(): void {
    this.stopped.next();
    this.stopped.complete();
  }

  status(): SweepStatus {
    return { state: this.cadence.isFailingAfter(this.failures.longest()) ? 'failing' : 'well' };
  }

  private async pass(): Promise<void> {
    try {
      const leftUndone = await this.work();
      this.failures.passLeftUndone(leftUndone.map(({ subject }) => subject));
    } catch (error) {
      this.logger.error('Sweep failed', error);
      this.failures.passFailed();
      this.failedPasses.next();
    }
  }
}
