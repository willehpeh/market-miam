import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Subject } from 'rxjs';
import { DataEncryptionKeyStore, InMemoryDataEncryptionKeyStore, KeyName, KeyShreddedError } from '@market-miam/event-sourcing';
import { apiTestModule, fixedClock, startApp } from '../testing/api-test-app';
import { SHRED_SWEEP_TICKS } from './shred-sweep';

describe('The shred sweep', () => {
  let app: INestApplication;
  let keys: InMemoryDataEncryptionKeyStore;
  let ticks: Subject<void>;

  beforeEach(async () => {
    keys = new InMemoryDataEncryptionKeyStore();
    ticks = new Subject<void>();
    app = await startApp(
      apiTestModule({ clock: fixedClock })
        .overrideProvider(DataEncryptionKeyStore).useValue(keys)
        .overrideProvider(SHRED_SWEEP_TICKS).useValue(ticks),
    );
  });

  afterEach(async () => {
    await app.close();
  });

  it('sweeps again on the next tick after a sweep fails', async () => {
    await keys.getOrCreateKeyFor(new KeyName('acme-bakery', 'legal'));
    await keys.scheduleShred(new KeyName('acme-bakery', 'legal'), new Date(fixedClock.now().value()));

    keys.goUnreachable();
    ticks.next();
    await new Promise((resolve) => setImmediate(resolve));
    keys.comeBack();
    ticks.next();

    await expect(keys.getOrCreateKeyFor(new KeyName('acme-bakery', 'legal'))).rejects.toThrow(KeyShreddedError);
  });
});
