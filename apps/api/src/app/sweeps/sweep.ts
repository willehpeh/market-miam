import { Logger } from '@nestjs/common';
import { Attributes, Exception, SpanStatusCode, trace } from '@opentelemetry/api';
import { EMPTY, exhaustMap, merge, SchedulerLike, Subject, switchMap, takeUntil } from 'rxjs';
import { FailureCause } from '@market-miam/event-sourcing';
import { Cadence } from './cadence';
import { FailureStreaks } from './failure-streaks';

const tracer = trace.getTracer('sweeps');

export interface SweepFailure {
  subject: string;
  cause: unknown;
}

export interface SweepStatus {
  name: string;
  state: 'well' | 'failing' | 'silent';
  wholePassesFailedInARow: number;
  subjectsFailing: number;
  mostTriesFailedInARow: number;
  secondsSinceLastPass: number;
}

export class Sweep {
  private readonly stopped = new Subject<void>();
  private readonly finishedPasses = new Subject<'done' | 'failed whole'>();
  private readonly logger: Logger;
  private readonly streaks = new FailureStreaks();
  private lastPassFinishedAt: number;

  constructor(
    private readonly name: string,
    private readonly cadence: Cadence,
    private readonly scheduler: SchedulerLike,
    private readonly pass: () => Promise<SweepFailure[]>,
  ) {
    this.logger = new Logger(name);
    this.lastPassFinishedAt = scheduler.now();
  }

  start(): void {
    const retries = this.finishedPasses.pipe(
      switchMap((pass) => (pass === 'failed whole' ? this.cadence.retryAfterAFailedPass(this.scheduler) : EMPTY)),
    );
    merge(this.cadence.ticks(this.scheduler), retries)
      .pipe(
        exhaustMap(() => this.judgedPass()),
        takeUntil(this.stopped),
      )
      .subscribe();
  }

  stop(): void {
    this.stopped.next();
    this.stopped.complete();
  }

  status(): SweepStatus {
    const msSinceLastPass = this.scheduler.now() - this.lastPassFinishedAt;
    return {
      name: this.name,
      state: this.stateAfter(msSinceLastPass),
      wholePassesFailedInARow: this.streaks.ofWholePasses(),
      subjectsFailing: this.streaks.subjectsFailing(),
      mostTriesFailedInARow: this.streaks.longestOfASubject(),
      secondsSinceLastPass: Math.round(msSinceLastPass / 1000),
    };
  }

  private stateAfter(msSinceLastPass: number): SweepStatus['state'] {
    if (this.streaks.haveLastedTooLong()) {
      return 'failing';
    }
    return this.cadence.isSilentAfter(msSinceLastPass) ? 'silent' : 'well';
  }

  private async judgedPass(): Promise<void> {
    try {
      const failures = await this.pass();
      this.streaks.passEndedWith(failures.map(({ subject }) => subject));
      failures.forEach((failure) => this.report(failure));
      this.finished('done');
    } catch (cause) {
      this.streaks.passFailed();
      this.logger.error('Sweep failed', cause);
      this.traceError('sweep pass failed', 'sweep-pass-failed', cause, { 'sweep.whole_passes_failed_in_a_row': this.streaks.ofWholePasses() });
      this.finished('failed whole');
    }
  }

  private report({ subject, cause }: SweepFailure): void {
    this.logger.error(`Sweep failed on ${subject}`, cause);
    this.traceError('sweep failure', 'sweep-failure', cause, {
      'sweep.subject': subject,
      'sweep.tries_failed_in_a_row': this.streaks.of(subject),
    });
  }

  private finished(pass: 'done' | 'failed whole'): void {
    this.lastPassFinishedAt = this.scheduler.now();
    this.finishedPasses.next(pass);
  }

  private traceError(name: string, slug: string, cause: unknown, attributes: Attributes): void {
    const { type, code } = FailureCause.of(cause);
    const span = tracer.startSpan(name, {
      attributes: { 'sweep.name': this.name, ...attributes, 'error.type': type, ...(code ? { 'error.code': code } : {}), 'exception.slug': slug },
    });
    span.recordException(cause as Exception);
    span.setStatus({ code: SpanStatusCode.ERROR });
    span.end();
  }
}
