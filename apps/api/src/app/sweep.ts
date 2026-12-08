import { Logger } from '@nestjs/common';
import { catchError, EMPTY, exhaustMap, from, Observable, Subject, takeUntil } from 'rxjs';

export class Sweep {
  private readonly stopped = new Subject<void>();
  private readonly logger: Logger;

  constructor(
    name: string,
    private readonly ticks: Observable<unknown>,
    private readonly work: () => Promise<unknown>,
  ) {
    this.logger = new Logger(name);
  }

  start(): void {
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

  stop(): void {
    this.stopped.next();
    this.stopped.complete();
  }
}
