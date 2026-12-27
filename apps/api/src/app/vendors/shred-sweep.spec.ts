import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { DataEncryptionKeyStore, InMemoryDataEncryptionKeyStore, KeyName, KeyShreddedError } from '@market-miam/event-sourcing';
import { apiTestModule, fixedClock, startApp } from '../testing/api-test-app';
import { SweepTime } from '../testing/sweep-time';

describe('The shred sweep', () => {
  let app: INestApplication;
  let keys: InMemoryDataEncryptionKeyStore;
  let sweepTime: SweepTime;

  beforeEach(async () => {
    keys = new InMemoryDataEncryptionKeyStore();
    sweepTime = new SweepTime();
    app = await startApp(
      apiTestModule({ clock: fixedClock, sweepTime })
        .overrideProvider(DataEncryptionKeyStore).useValue(keys),
    );
  });

  afterEach(async () => {
    await app.close();
  });

  it('sweeps again a minute after a sweep fails, not a day', async () => {
    await keys.getOrCreateKeyFor(new KeyName('acme-bakery', 'legal'));
    await keys.scheduleShred(new KeyName('acme-bakery', 'legal'), new Date(fixedClock.now().value()));

    keys.goUnreachable();
    sweepTime.aMinutePasses();
    await new Promise((resolve) => setImmediate(resolve));
    keys.comeBack();
    sweepTime.aMinutePasses();

    await expect(keys.getOrCreateKeyFor(new KeyName('acme-bakery', 'legal'))).rejects.toThrow(KeyShreddedError);
  });

  it('shreds the keys that fall due once a day, not sooner', async () => {
    sweepTime.aMinutePasses();
    await new Promise((resolve) => setImmediate(resolve));
    await keys.getOrCreateKeyFor(new KeyName('acme-bakery', 'legal'));
    await keys.scheduleShred(new KeyName('acme-bakery', 'legal'), new Date(fixedClock.now().value()));

    sweepTime.anHourPasses();
    await new Promise((resolve) => setImmediate(resolve));
    await expect(keys.getOrCreateKeyFor(new KeyName('acme-bakery', 'legal'))).resolves.toBeDefined();

    sweepTime.aDayPasses();
    await new Promise((resolve) => setImmediate(resolve));
    await expect(keys.getOrCreateKeyFor(new KeyName('acme-bakery', 'legal'))).rejects.toThrow(KeyShreddedError);
  });
});
