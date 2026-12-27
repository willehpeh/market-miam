import { Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { exhaustMap, merge, Observable, Subject, switchMap, takeUntil, timer } from 'rxjs';

const RETRY_AFTER_A_FAILED_PASS_MS = 60 * 1000;
const FAILING_AFTER_FAILED_PASSES_IN_A_ROW = 5;

export interface SweepStatus {
  state: 'well' | 'failing';
}

export class Sweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly stopped = new Subject<void>();
  private readonly failedPasses = new Subject<void>();
  private readonly logger: Logger;
  private failedPassesInARow = 0;

  constructor(
    name: string,
    private readonly ticks: Observable<unknown>,
    private readonly work: () => Promise<unknown>,
  ) {
    this.logger = new Logger(name);
  }

  onApplicationBootstrap(): void {
    const retries = this.failedPasses.pipe(switchMap(() => timer(RETRY_AFTER_A_FAILED_PASS_MS)));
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
    return { state: this.failedPassesInARow >= FAILING_AFTER_FAILED_PASSES_IN_A_ROW ? 'failing' : 'well' };
  }

  private async pass(): Promise<void> {
    try {
      await this.work();
      this.failedPassesInARow = 0;
    } catch (error) {
      this.logger.error('Sweep failed', error);
      this.failedPassesInARow += 1;
      this.failedPasses.next();
    }
  }
}
