import { Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Attributes, Exception, SpanStatusCode, trace } from '@opentelemetry/api';
import { exhaustMap, merge, Observable, Subject, switchMap, takeUntil } from 'rxjs';
import { FailureCause } from '@market-miam/event-sourcing';
import { Cadence } from './cadence';
import { FailureStreaks } from './failure-streaks';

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
      leftUndone.forEach(({ subject, failure }) =>
        this.traceError('sweep left undone', failure, { 'sweep.subject': subject, 'sweep.failed_passes_in_a_row': this.failures.of(subject) }),
      );
    } catch (failure) {
      this.logger.error('Sweep failed', failure);
      this.failures.passFailed();
      this.traceError('sweep pass failed', failure, { 'sweep.failed_passes_in_a_row': this.failures.ofWholePasses() });
      this.failedPasses.next();
    }
    this.lastPassFinishedAt = Date.now();
  }

  private traceError(name: string, failure: unknown, attributes: Attributes): void {
    const span = tracer.startSpan(name, {
      attributes: { 'sweep.name': this.name, ...attributes, 'error.type': FailureCause.of(failure).type },
    });
    span.recordException(failure as Exception);
    span.setStatus({ code: SpanStatusCode.ERROR });
    span.end();
  }
}
