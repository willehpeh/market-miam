import { Inject, Injectable, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Observable, timer } from 'rxjs';
import { Clock } from '@market-miam/common';
import { DataEncryptionKeyStore } from '@market-miam/event-sourcing';
import { Sweep } from '../sweep';

// Each emission means "shred whatever keys are due now". Tests swap in their own ticks.
export const SHRED_SWEEP_TICKS = 'SHRED_SWEEP_TICKS';

const DAY_MS = 24 * 60 * 60 * 1000;

// ponytail: an in-process timer, from boot then daily, so a due key dies within a day. It
// relies on the API never sleeping (Render's paid plans don't). If it ever does, run
// shredDue from a Render Cron Job through an apps/api entry point, not raw SQL.
export const dailyShredSweep = { provide: SHRED_SWEEP_TICKS, useFactory: () => timer(0, DAY_MS) };

// Ends the retention of keys that outlive their subject's erasure (ADR 0056).
@Injectable()
export class ShredSweep implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly sweep: Sweep;

  constructor(keys: DataEncryptionKeyStore, clock: Clock, @Inject(SHRED_SWEEP_TICKS) ticks: Observable<unknown>) {
    this.sweep = new Sweep(ShredSweep.name, ticks, () => keys.shredDue(new Date(clock.now().value())));
  }

  onApplicationBootstrap(): void {
    this.sweep.start();
  }

  onApplicationShutdown(): void {
    this.sweep.stop();
  }
}
