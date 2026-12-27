import { Provider } from '@nestjs/common';
import { Observable, timer } from 'rxjs';
import { Clock } from '@market-miam/common';
import { DataEncryptionKeyStore } from '@market-miam/event-sourcing';
import { Sweep } from '../sweep';

export const SHRED_SWEEP_TICKS = 'SHRED_SWEEP_TICKS';

const NAME = 'ShredSweep';
const DAY_MS = 24 * 60 * 60 * 1000;

export const ShredSweep: Provider[] = [
  { provide: SHRED_SWEEP_TICKS, useFactory: () => timer(0, DAY_MS) },
  {
    provide: Symbol(NAME),
    useFactory: (keys: DataEncryptionKeyStore, clock: Clock, ticks: Observable<unknown>) =>
      new Sweep(NAME, ticks, async () => {
        await keys.shredDue(new Date(clock.now().value()));
        return [];
      }),
    inject: [DataEncryptionKeyStore, Clock, SHRED_SWEEP_TICKS],
  },
];
