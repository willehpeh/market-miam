import { describe, expect, it } from 'vitest';
import {
  DataEncryptionKeyStore,
  DataKey,
  DomainEvent,
  FoundKeys,
  InMemoryDataEncryptionKeyStore,
  InMemoryEventStore,
  PersonalDataEncryption,
  PersonalDataAuthenticationError,
  PersonalDataFields,
  PersonalDataNotTextError,
  PersonalDataSubjectMissingError,
  SHREDDED,
  ShreddingEventStore,
  SubjectKeys,
  KeyName,
} from '@market-miam/event-sourcing';

const vendorPersonalData: PersonalDataFields = { VendorRegistered: ['email'] };
const v1 = { vendorId: 'v1' };

function shreddingOver(inner = new InMemoryEventStore()) {
  const keys = new InMemoryDataEncryptionKeyStore();
  return { store: new ShreddingEventStore(inner, new PersonalDataEncryption(vendorPersonalData, new SubjectKeys(keys, 'vendorId'))), inner, keys };
}

const registered = (email: unknown): DomainEvent => ({
  type: 'VendorRegistered',
  payload: { vendorId: 'v1', registeredAt: '2026-07-06T00:00:00Z', email },
  version: 1,
});

const marketOpened: DomainEvent = { type: 'MarketOpened', payload: { marketId: 'market-1' }, version: 1 };

async function tamperWithTheEmailOf(streamId: string, inner: InMemoryEventStore): Promise<void> {
  const [stored] = await inner.load(streamId);
  const [, , iv, tag, ciphertext] = (stored.payload['email'] as string).split(':');
  const bytes = Buffer.from(ciphertext, 'base64');
  bytes[0] ^= 0xff;
  stored.payload['email'] = `enc:v2:${iv}:${tag}:${bytes.toString('base64')}`;
}

describe('ShreddingEventStore', () => {
  it('encrypts registered PII fields at rest and decrypts them on load', async () => {
    const { store, inner } = shreddingOver();

    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [atRest] = await inner.load('vendor-v1');
    expect(atRest.payload['email']).toMatch(/^enc:v2:/);

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload).toEqual({
      vendorId: 'v1',
      registeredAt: '2026-07-06T00:00:00Z',
      email: 'vendor@example.com',
    });
  });

  // The prefix check above only says an envelope was written. This says the thing
  // the class exists for: the plaintext is not recoverable from what was stored.
  // A no-op cipher emitting `enc:v2:<iv>:<tag>:<base64 plaintext>` passes the
  // prefix check and fails this one.
  it('leaves no trace of the plaintext in the stored event', async () => {
    const { store, inner } = shreddingOver();

    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [atRest] = await inner.load('vendor-v1');
    expect(JSON.stringify(atRest)).not.toContain('vendor@example.com');

    // ...and not merely base64-hidden inside the envelope's ciphertext segment.
    const [, , , , ciphertext] = (atRest.payload['email'] as string).split(':');
    expect(Buffer.from(ciphertext, 'base64').toString('utf8')).not.toContain('vendor@example.com');
  });

  it('leaves unregistered fields of a registered event as plaintext at rest', async () => {
    const { store, inner } = shreddingOver();

    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [atRest] = await inner.load('vendor-v1');
    expect(atRest.payload['vendorId']).toBe('v1');
    expect(atRest.payload['registeredAt']).toBe('2026-07-06T00:00:00Z');
  });

  it('decrypts PII fields on loadFrom', async () => {
    const { store } = shreddingOver();

    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [loaded] = await store.loadFrom(0, 10);
    expect(loaded.payload['email']).toBe('vendor@example.com');
  });

  it('decrypts the personal fields of the events in a page', async () => {
    const { store } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const page = await store.page(['VendorRegistered'], 0, 10);

    expect(page.events.map((event) => event.payload['email'])).toEqual(['vendor@example.com']);
  });

  it('answers a page of other types when the log has an event that cannot be decrypted', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);
    await store.append('market-1', [marketOpened], 0);
    await tamperWithTheEmailOf('vendor-v1', inner);

    const page = await store.page(['MarketOpened'], 0, 10);

    expect(page.events.map((event) => event.type)).toEqual(['MarketOpened']);
  });

  it('refuses a page of the type of an event that cannot be decrypted', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);
    await tamperWithTheEmailOf('vendor-v1', inner);

    await expect(store.page(['VendorRegistered'], 0, 10)).rejects.toThrow(PersonalDataAuthenticationError);
  });

  it('decrypts the personal fields of the event at a position', async () => {
    const { store } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);
    const [stored] = await store.load('vendor-v1');

    const found = await store.at(stored.globalPosition);

    expect(found.payload['email']).toBe('vendor@example.com');
  });

  it('round-trips an event type outside the registry untouched', async () => {
    const { store, inner } = shreddingOver();
    const opened: DomainEvent = { type: 'StorefrontOpened', payload: { vendorId: 'v1' }, version: 1 };

    await store.append('storefront-v1', [opened], 0, v1);

    const [atRest] = await inner.load('storefront-v1');
    expect(atRest.payload).toEqual({ vendorId: 'v1' });
  });

  it('reads shredded PII fields back as the SHREDDED sentinel', async () => {
    const { store, keys } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    await keys.shred(new KeyName('v1'));

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload).toEqual({
      vendorId: 'v1',
      registeredAt: '2026-07-06T00:00:00Z',
      email: SHREDDED,
    });
  });

  describe('with an event type scoped to its own key (ADR 0056)', () => {
    const recorded: DomainEvent = { type: 'IdentityRecorded', payload: { siret: '73282932000074' }, version: 1 };

    function scopedStore() {
      const inner = new InMemoryEventStore();
      const keys = new InMemoryDataEncryptionKeyStore();
      const store = new ShreddingEventStore(
        inner,
        new PersonalDataEncryption(
          { ...vendorPersonalData, IdentityRecorded: ['siret'] },
          new SubjectKeys(keys, 'vendorId', { IdentityRecorded: 'legal' }),
        ),
      );
      return { store, keys };
    }

    it('survives the shredding of the subject key', async () => {
      const { store, keys } = scopedStore();
      await store.append('vendor-v1', [registered('vendor@example.com'), recorded], 0, v1);

      await keys.shred(new KeyName('v1'));

      const loaded = await store.load('vendor-v1');
      expect(loaded.map((event) => event.payload)).toEqual([
        { vendorId: 'v1', registeredAt: '2026-07-06T00:00:00Z', email: SHREDDED },
        { siret: '73282932000074' },
      ]);
    });

    it('is shredded with its own scoped key', async () => {
      const { store, keys } = scopedStore();
      await store.append('vendor-v1', [registered('vendor@example.com'), recorded], 0, v1);

      await keys.shred(new KeyName('v1', 'legal'));

      const loaded = await store.load('vendor-v1');
      expect(loaded.map((event) => event.payload)).toEqual([
        { vendorId: 'v1', registeredAt: '2026-07-06T00:00:00Z', email: 'vendor@example.com' },
        { siret: SHREDDED },
      ]);
    });
  });

  it('passes plaintext PII through on read without decrypting', async () => {
    const { store, inner } = shreddingOver();
    await inner.append('vendor-v1', [registered('plain@example.com')], 0, v1);

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload['email']).toBe('plain@example.com');
  });

  it('refuses an append that carries personal data with no subject in metadata', async () => {
    const { store, inner } = shreddingOver();

    await expect(store.append('vendor-v1', [registered('vendor@example.com')], 0)).rejects.toThrow(
      PersonalDataSubjectMissingError,
    );
    expect(await inner.load('vendor-v1')).toEqual([]);
  });

  it('refuses a personal data append whose subject is empty', async () => {
    const { store } = shreddingOver();

    await expect(store.append('vendor-v1', [registered('vendor@example.com')], 0, { vendorId: '' })).rejects.toThrow(
      PersonalDataSubjectMissingError,
    );
  });

  it('appends an event outside the registry without requiring subject metadata', async () => {
    const { store, inner } = shreddingOver();
    const opened: DomainEvent = { type: 'StorefrontOpened', payload: { note: 'plain' }, version: 1 };

    await store.append('storefront-v1', [opened], 0);

    expect(await inner.load('storefront-v1')).toHaveLength(1);
  });

  it('round-trips a multi-event PII batch appended in one call', async () => {
    const { store } = shreddingOver();

    await store.append(
      'vendor-v1',
      [registered('first@example.com'), registered('second@example.com')],
      0,
      v1,
    );

    const loaded = await store.load('vendor-v1');
    expect(loaded.map((e) => e.payload['email'])).toEqual(['first@example.com', 'second@example.com']);
  });

  it('round-trips a PII batch appended at a non-zero stream position', async () => {
    // The one shape that pins the whole AAD position prediction: at expected 0
    // the base term vanishes, and a single-event batch hides the index term.
    const { store } = shreddingOver();
    await store.append('vendor-v1', [registered('first@example.com')], 0, v1);

    await store.append(
      'vendor-v1',
      [registered('second@example.com'), registered('third@example.com')],
      1,
      v1,
    );

    const loaded = await store.load('vendor-v1');
    expect(loaded.map((e) => e.payload['email'])).toEqual([
      'first@example.com',
      'second@example.com',
      'third@example.com',
    ]);
  });

  describe('resolving data keys', () => {
    // Each lookup is a data_keys query in production: a 10,000-event PII stream
    // paid 10,000 of them per load (M6, baseline 2026-10-29).
    class SpyDataEncryptionKeyStore implements DataEncryptionKeyStore {
      private found = 0;

      constructor(private readonly keys: DataEncryptionKeyStore = new InMemoryDataEncryptionKeyStore()) {}

      getOrCreateKeyFor(name: KeyName): Promise<DataKey> {
        return this.keys.getOrCreateKeyFor(name);
      }

      findKeysFor(names: KeyName[]): Promise<FoundKeys> {
        this.found++;
        return this.keys.findKeysFor(names);
      }

      shred(name: KeyName): Promise<void> {
        return this.keys.shred(name);
      }

      scheduleShred(name: KeyName, at: Date): Promise<void> {
        return this.keys.scheduleShred(name, at);
      }

      shredDue(now: Date): Promise<void> {
        return this.keys.shredDue(now);
      }

      lookups(): number {
        return this.found;
      }
    }

    const edited = (name: string): DomainEvent => ({ type: 'Edited', payload: { name, phone: 'P' }, version: 1 });

    function storeOver<K extends DataEncryptionKeyStore>(keys: K) {
      return { store: new ShreddingEventStore(new InMemoryEventStore(), new PersonalDataEncryption({ Edited: ['name', 'phone'] }, new SubjectKeys(keys, 'vendorId'))), keys };
    }

    it('looks up the data keys in one call per read, across streams', async () => {
      const { store, keys } = storeOver(new SpyDataEncryptionKeyStore());
      await store.append('vendor-v1', [edited('A'), edited('B')], 0, v1);
      await store.append('vendor-v2', [edited('C'), edited('D')], 0, { vendorId: 'v2' });

      const loaded = await store.loadFrom(0, 10);

      expect(keys.lookups()).toBe(1);
      expect(loaded.map((event) => event.payload['name'])).toEqual(['A', 'B', 'C', 'D']);
    });

    it('looks up no data keys for a read with nothing encrypted', async () => {
      const { store, keys } = storeOver(new SpyDataEncryptionKeyStore());
      await store.append('vendor-v1', [{ type: 'Opened', payload: {}, version: 1 }], 0, v1);

      await store.load('vendor-v1');

      expect(keys.lookups()).toBe(0);
    });

    // Nothing is kept across reads: a key shredded after one read is
    // gone from the next, as erasure requires.
    it('forgets keys between loads, so a shred lands on the next read', async () => {
      const { store, keys } = storeOver(new InMemoryDataEncryptionKeyStore());
      await store.append('vendor-v1', [edited('A')], 0, v1);
      await store.load('vendor-v1');

      await keys.shred(new KeyName('v1'));

      const [loaded] = await store.load('vendor-v1');
      expect(loaded.payload['name']).toBe(SHREDDED);
    });

    // A subscription calls loadFrom in a loop, the likeliest place to hoist one read
    // out of it for speed — and keep serving a shredded key to every later batch.
    it('forgets keys between loadFrom calls, so a shred lands on the next batch', async () => {
      const { store, keys } = storeOver(new InMemoryDataEncryptionKeyStore());
      await store.append('vendor-v1', [edited('A')], 0, v1);
      await store.loadFrom(0, 10);

      await keys.shred(new KeyName('v1'));

      const [loaded] = await store.loadFrom(0, 10);
      expect(loaded.payload['name']).toBe(SHREDDED);
    });
  });

  it('returns the stored event instance untouched when nothing needed decrypting', async () => {
    const { store, inner } = shreddingOver();
    const opened: DomainEvent = { type: 'StorefrontOpened', payload: {}, version: 1 };
    await store.append('storefront-v1', [opened], 0, v1);

    const [stored] = await inner.load('storefront-v1');
    const [loaded] = await store.load('storefront-v1');

    expect(loaded).toBe(stored);
  });

  it('refuses to encrypt a personal data field that is not text', async () => {
    const { store } = shreddingOver();

    await expect(store.append('vendor-v1', [registered(123)], 0, v1)).rejects.toThrow(PersonalDataNotTextError);
  });

  it('passes a null PII field through untouched on append and load', async () => {
    const { store, inner } = shreddingOver();

    await store.append('vendor-v1', [registered(null)], 0, v1);

    const [atRest] = await inner.load('vendor-v1');
    expect(atRest.payload['email']).toBeNull();

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload['email']).toBeNull();
  });

  it('reads PII as SHREDDED when a stored event carries an empty subject id', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [stored] = await inner.load('vendor-v1');
    stored.metadata = { vendorId: '' };

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload['email']).toBe(SHREDDED);
  });

  it('reads personal data as SHREDDED when a stored event carries a blank subject', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [stored] = await inner.load('vendor-v1');
    stored.metadata = { vendorId: '   ' };

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload['email']).toBe(SHREDDED);
  });

  it('reads personal data as SHREDDED when a stored event carries a subject with a colon', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [stored] = await inner.load('vendor-v1');
    stored.metadata = { vendorId: 'v1:other' };

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload['email']).toBe(SHREDDED);
  });

  it('reads PII as SHREDDED when a stored event carries no subject metadata', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [stored] = await inner.load('vendor-v1');
    delete stored.metadata;

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload['email']).toBe(SHREDDED);
    expect(loaded.payload['vendorId']).toBe('v1');
  });

  it('lets the catch-up path read past an event with no subject metadata', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);
    await store.append('vendor-v2', [registered('other@example.com')], 0, { vendorId: 'v2' });

    const [broken] = await inner.load('vendor-v1');
    delete broken.metadata;

    const fromCatchUp = await store.loadFrom(0, 10);
    expect(fromCatchUp.map((e) => e.payload['email'])).toEqual([SHREDDED, 'other@example.com']);
  });

  it('refuses to load a ciphertext that has been tampered with', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);

    const [stored] = await inner.load('vendor-v1');
    const [, , iv, tag, ct] = (stored.payload['email'] as string).split(':');
    const bytes = Buffer.from(ct, 'base64');
    bytes[0] ^= 0xff;
    stored.payload['email'] = `enc:v2:${iv}:${tag}:${bytes.toString('base64')}`;

    await expect(store.load('vendor-v1')).rejects.toThrow(PersonalDataAuthenticationError);
  });

  it('detects a ciphertext swapped between two same-type events in one stream', async () => {
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('first@example.com')], 0, v1);
    await store.append('vendor-v1', [registered('second@example.com')], 1, v1);

    const [first, second] = await inner.load('vendor-v1');
    const swapped = first.payload['email'];
    first.payload['email'] = second.payload['email'];
    second.payload['email'] = swapped;

    await expect(store.load('vendor-v1')).rejects.toThrow(PersonalDataAuthenticationError);
  });

  it('detects a ciphertext moved to a same-position event in another stream', async () => {
    // Same subject on both streams, so both encrypt under one key — only the AAD's
    // streamId component can tell the ciphertexts apart.
    const { store, inner } = shreddingOver();
    await store.append('vendor-v1', [registered('vendor@example.com')], 0, v1);
    await store.append('vendor-v1-other', [registered('other@example.com')], 0, v1);

    const [ours] = await inner.load('vendor-v1');
    const [theirs] = await inner.load('vendor-v1-other');
    ours.payload['email'] = theirs.payload['email'];

    await expect(store.load('vendor-v1')).rejects.toThrow(PersonalDataAuthenticationError);
  });

  it('still decrypts values encrypted under the enc:v1 envelope', async () => {
    const { store, inner, keys } = shreddingOver();
    const key = await keys.getOrCreateKeyFor(new KeyName('v1'));
    const encrypted = encryptV1('legacy@example.com', key, 'vendor-v1', 'VendorRegistered', 'email');
    await inner.append('vendor-v1', [{ type: 'VendorRegistered', payload: { vendorId: 'v1', email: encrypted }, version: 1 }], 0, v1);

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload['email']).toBe('legacy@example.com');
  });
});

// Encrypts a value the way the pre-v2 write path did: 3-part NUL-separated AAD,
// enc:v1 prefix. Pins that historical ciphertexts stay readable forever.
function encryptV1(value: string, key: DataKey, streamId: string, eventType: string, field: string): string {
  return `enc:v1:${key.encrypt(value, Buffer.from(`${streamId}\u0000${eventType}\u0000${field}`, 'utf8'))}`;
}
