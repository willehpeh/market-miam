import { Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { SchedulerLike } from 'rxjs';
import { Cadence } from './cadence';
import { Sweep, SweepFailure, SweepStatus } from './sweep';
import { SWEEP_SCHEDULER } from './sweep-scheduler';

@Injectable()
export class Sweeps implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly registered: Sweep[] = [];

  constructor(@Inject(SWEEP_SCHEDULER) private readonly scheduler: SchedulerLike) {}

  register(name: string, cadence: Cadence, pass: () => Promise<SweepFailure[]>): Sweep {
    const sweep = new Sweep(name, cadence, this.scheduler, pass);
    this.registered.push(sweep);
    return sweep;
  }

  onApplicationBootstrap(): void {
    this.registered.forEach((sweep) => sweep.start());
  }

  onApplicationShutdown(): void {
    this.registered.forEach((sweep) => sweep.stop());
  }

  status(): SweepStatus[] {
    return this.registered.map((sweep) => sweep.status());
  }
}
