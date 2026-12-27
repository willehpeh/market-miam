import { Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { FailureStreaks } from './failure-streaks';
import { Exception, SpanStatusCode, trace } from '@opentelemetry/api';
import { FailureCause } from '@market-miam/event-sourcing';
import { exhaustMap, merge, Observable, Subject, switchMap, takeUntil } from 'rxjs';
import { Cadence } from './cadence';

const tracer = trace.getTracer('sweeps');

export interface LeftUndone {
  subject: string;
  failure: unknown;
}

export interface SweepStatus {
  name: string;
  state: 'well' | 'failing' | 'silent';
  failedPassesInARow: number;
  leftUndone: number;
  secondsSinceLastPass: number;
}

export class Sweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly stopped = new Subject<void>();
  private readonly failedPasses = new Subject<void>();
  private readonly logger: Logger;
  private readonly failures = new FailureStreaks();
  private lastPassFinishedAt = Date.now();

  constructor(
    private readonly name: string,
    private readonly cadence: Cadence,
    private readonly ticks: Observable<unknown>,
    private readonly work: () => Promise<LeftUndone[]>,
  ) {
    this.logger = new Logger(name);
  }

  onApplicationBootstrap(): void {
    this.lastPassFinishedAt = Date.now();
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
    const msSinceLastPass = Date.now() - this.lastPassFinishedAt;
    return {
      name: this.name,
      state: this.stateAfter(msSinceLastPass),
      failedPassesInARow: this.failures.longest(),
      leftUndone: this.failures.subjectsLeftUndone(),
      secondsSinceLastPass: Math.round(msSinceLastPass / 1000),
    };
  }

  private stateAfter(msSinceLastPass: number): SweepStatus['state'] {
    if (this.cadence.isFailingAfter(this.failures.longest())) {
      return 'failing';
    }
    return this.cadence.isSilentAfter(msSinceLastPass) ? 'silent' : 'well';
  }

  private async pass(): Promise<void> {
    try {
      const leftUndone = await this.work();
      this.failures.passLeftUndone(leftUndone.map(({ subject }) => subject));
      leftUndone.forEach((undone) => this.trace(undone));
    } catch (error) {
      this.logger.error('Sweep failed', error);
      this.failures.passFailed();
      this.failedPasses.next();
    }
    this.lastPassFinishedAt = Date.now();
  }

  private trace({ subject, failure }: LeftUndone): void {
    const span = tracer.startSpan('sweep left undone', {
      attributes: {
        'sweep.name': this.name,
        'sweep.subject': subject,
        'sweep.failed_passes_in_a_row': this.failures.of(subject),
        'error.type': FailureCause.of(failure).type,
      },
    });
    span.recordException(failure as Exception);
    span.setStatus({ code: SpanStatusCode.ERROR });
    span.end();
  }
}
