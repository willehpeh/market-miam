import { TestingModuleBuilder } from '@nestjs/testing';
import { VirtualTimeScheduler } from 'rxjs';
import { SWEEP_SCHEDULER } from '../sweeps/sweep-scheduler';

const MINUTE_MS = 60 * 1000;
const JUST_SHORT_OF_THE_NEXT_TICK_MS = -1;

export class SweepTime {
  private readonly scheduler = new VirtualTimeScheduler();
  private elapsedMs = JUST_SHORT_OF_THE_NEXT_TICK_MS;

  driveIn(builder: TestingModuleBuilder): TestingModuleBuilder {
    return builder.overrideProvider(SWEEP_SCHEDULER).useValue(this.scheduler);
  }

  halfAMinutePasses(): void {
    this.passes(MINUTE_MS / 2);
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
