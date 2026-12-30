import { describe, expect, it } from 'vitest';
import {
  DomainEvent,
  InMemoryCheckpoint,
  InMemoryDataEncryptionKeyStore,
  InMemoryEventStore,
  PersonalDataAuthenticationError,
  PersonalDataEncryption,
  ProjectionSubscription,
  ShreddingEventStore,
  SubjectKeys,
} from '@market-miam/event-sourcing';
import { asProjection } from './as-projection';
import { FakeEventHandler } from './fake-event-handler';
import { tamperWithTheEmailOf } from './tampering';

const vendorRegistered: DomainEvent = { type: 'VendorRegistered', payload: { vendorId: 'v1', email: 'vendor@example.com' }, version: 1 };
const marketOpened: DomainEvent = { type: 'MarketOpened', payload: { marketId: 'market-1' }, version: 1 };

describe('A subscription reads only its own event types', () => {
  it('keeps handling its events when an event of another type cannot be decrypted, while the subscription of that type fails', async () => {
    const inner = new InMemoryEventStore();
    const store = new ShreddingEventStore(inner, new PersonalDataEncryption({ VendorRegistered: ['email'] }, new SubjectKeys(new InMemoryDataEncryptionKeyStore(), 'vendorId')));
    await store.append('vendor-v1', [vendorRegistered], 0, { vendorId: 'v1' });
    await store.append('market-1', [marketOpened], 0);
    await tamperWithTheEmailOf('vendor-v1', inner);
    const markets = new FakeEventHandler(['MarketOpened']);
    const vendors = new FakeEventHandler(['VendorRegistered']);

    await new ProjectionSubscription(store, asProjection(markets), new InMemoryCheckpoint('markets')).poll();
    const vendorsPoll = new ProjectionSubscription(store, asProjection(vendors), new InMemoryCheckpoint('vendors')).poll();

    await expect(vendorsPoll).rejects.toThrow(PersonalDataAuthenticationError);
    expect(markets.handled().map((event) => event.type)).toEqual(['MarketOpened']);
    expect(vendors.handled()).toEqual([]);
  });
});
