import { Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { catchError, EMPTY, exhaustMap, from, Observable, Subject, takeUntil } from 'rxjs';

export class Sweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly stopped = new Subject<void>();
  private readonly logger: Logger;

  constructor(
    name: string,
    private readonly ticks: Observable<unknown>,
    private readonly work: () => Promise<unknown>,
  ) {
    this.logger = new Logger(name);
  }

  onApplicationBootstrap(): void {
    this.ticks
      .pipe(
        exhaustMap(() =>
          from(this.work()).pipe(
            catchError((error: unknown) => {
              this.logger.error('Sweep failed', error);
              return EMPTY;
            }),
          ),
        ),
        takeUntil(this.stopped),
      )
      .subscribe();
  }

  onApplicationShutdown(): void {
    this.stopped.next();
    this.stopped.complete();
  }
}
