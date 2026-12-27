import { Provider } from '@nestjs/common';
import { Observable } from 'rxjs';
import { Clock } from '@market-miam/common';
import { DataEncryptionKeyStore } from '@market-miam/event-sourcing';
import { Cadence } from '../sweeps/cadence';
import { Sweep } from '../sweeps/sweep';
import { Sweeps } from '../sweeps/sweeps';

export const SHRED_SWEEP_TICKS = 'SHRED_SWEEP_TICKS';

const NAME = 'ShredSweep';
const DAILY = Cadence.daily();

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
