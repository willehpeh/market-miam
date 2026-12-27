import { Provider } from '@nestjs/common';
import { Observable } from 'rxjs';
import { Clock } from '@market-miam/common';
import { DataEncryptionKeyStore } from '@market-miam/event-sourcing';
import { Cadence } from '../cadence';
import { Sweep } from '../sweep';
import { Sweeps } from '../sweeps';

export const SHRED_SWEEP_TICKS = 'SHRED_SWEEP_TICKS';

const NAME = 'ShredSweep';
const DAY_MS = 24 * 60 * 60 * 1000;

const DAILY = Cadence.every(DAY_MS);

export const ShredSweep: Provider[] = [
  { provide: SHRED_SWEEP_TICKS, useFactory: () => DAILY.ticks() },
  {
    provide: Symbol(NAME),
    useFactory: (sweeps: Sweeps, keys: DataEncryptionKeyStore, clock: Clock, ticks: Observable<unknown>) =>
      sweeps.register(new Sweep(NAME, DAILY, ticks, async () => {
        await keys.shredDue(new Date(clock.now().value()));
        return [];
      })),
    inject: [Sweeps, DataEncryptionKeyStore, Clock, SHRED_SWEEP_TICKS],
  },
];
