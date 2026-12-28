import { Provider } from '@nestjs/common';
import { Clock } from '@market-miam/common';
import { DataEncryptionKeyStore } from '@market-miam/event-sourcing';
import { Cadence } from '../sweeps/cadence';
import { Sweeps } from '../sweeps/sweeps';

const NAME = 'ShredSweep';

export const ShredSweep: Provider = {
  provide: Symbol(NAME),
  useFactory: (sweeps: Sweeps, keys: DataEncryptionKeyStore, clock: Clock) =>
    sweeps.register(NAME, Cadence.daily(), async () => {
      await keys.shredDue(new Date(clock.now().value()));
      return [];
    }),
  inject: [Sweeps, DataEncryptionKeyStore, Clock],
};
