import { Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { exhaustMap, merge, Observable, Subject, switchMap, takeUntil, timer } from 'rxjs';

const RETRY_AFTER_A_FAILED_PASS_MS = 60 * 1000;

export class Sweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly stopped = new Subject<void>();
  private readonly failedPasses = new Subject<void>();
  private readonly logger: Logger;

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

  private async pass(): Promise<void> {
    try {
      await this.work();
    } catch (error) {
      this.logger.error('Sweep failed', error);
      this.failedPasses.next();
    }
  }
}
