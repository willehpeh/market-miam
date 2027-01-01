import { Inject, Injectable, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { SchedulerLike } from 'rxjs';
import { Cadence } from './cadence';
import { Sweep, SweepFailure, SweepStatus } from './sweep';
import { SWEEP_SCHEDULER } from './sweep-scheduler';
import { WorkInFlight } from '../shutdown/work-in-flight';

@Injectable()
export class Sweeps implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly registered: Sweep[] = [];

  constructor(
    @Inject(SWEEP_SCHEDULER) private readonly scheduler: SchedulerLike,
    private readonly inFlight: WorkInFlight,
  ) {}

  register(name: string, cadence: Cadence, pass: () => Promise<SweepFailure[]>): Sweep {
    const sweep = new Sweep(name, cadence, this.scheduler, () => this.inFlight.track(name, pass()));
    this.registered.push(sweep);
    return sweep;
  }

  onApplicationBootstrap(): void {
    this.registered.forEach((sweep) => sweep.start());
  }

  onModuleDestroy(): void {
    this.registered.forEach((sweep) => sweep.stop());
  }

  status(): SweepStatus[] {
    return this.registered.map((sweep) => sweep.status());
  }
}
