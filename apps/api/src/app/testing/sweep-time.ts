import { TestingModuleBuilder } from '@nestjs/testing';
import { VirtualAction, VirtualTimeScheduler } from 'rxjs';
import { SWEEP_SCHEDULER } from '../sweeps/sweep-scheduler';

const MINUTE_MS = 60 * 1000;

export class SweepTime {
  private readonly scheduler = new VirtualTimeScheduler(VirtualAction, -1);
  private elapsedMs = 0;

  driveIn(builder: TestingModuleBuilder): TestingModuleBuilder {
    return builder.overrideProvider(SWEEP_SCHEDULER).useValue(this.scheduler);
  }

  aMinutePasses(): void {
    this.passes(MINUTE_MS);
  }

  anHourPasses(): void {
    this.passes(60 * MINUTE_MS);
  }

  aDayPasses(): void {
    this.passes(24 * 60 * MINUTE_MS);
  }

  private passes(ms: number): void {
    this.elapsedMs += ms;
    this.scheduler.maxFrames = this.elapsedMs;
    this.scheduler.flush();
    this.scheduler.frame = this.elapsedMs;
  }
}
