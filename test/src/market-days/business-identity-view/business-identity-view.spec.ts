import { CheckpointedProjection, DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription, Projection } from '@market-miam/event-sourcing';
import { legalIdentityProvided, vendorRegistered, vendorStream } from '../vendor-events';

type BusinessIdentityView = { changedAt: string | null };

class InMemoryBusinessIdentityViews {
  async findByVendor(_vendorId: string): Promise<BusinessIdentityView | undefined> {
    return undefined;
  }
}

@CheckpointedProjection('business-identity-view')
class BusinessIdentityViewProjection implements Projection {
  constructor(readonly views: InMemoryBusinessIdentityViews) {}

  eventTypes(): string[] {
    return [];
  }

  async handle(): Promise<void> {
    return;
  }

  async reset(): Promise<void> {
    return;
  }
}

describe('BusinessIdentityView', () => {
  let store: InMemoryEventStore;
  let views: InMemoryBusinessIdentityViews;
  let subscription: PollingSubscription;

  const given = (...history: DomainEvent[]): void =>
    store.seedWith(vendorStream('vendor-id'), history, { vendorId: 'vendor-id' });

  beforeEach(() => {
    store = new InMemoryEventStore();
    views = new InMemoryBusinessIdentityViews();
    subscription = new PollingSubscription(store, new BusinessIdentityViewProjection(views), new InMemoryCheckpoint('business-identity-view'));
    given(vendorRegistered('vendor-id', { registeredAt: '2026-09-01T08:00:00.000Z', email: 'marie@example.fr' }));
  });

  it('records when the business identity was first given', async () => {
    given(legalIdentityProvided('vendor-id', { providedAt: '2026-11-12T09:00:00.000Z' }));

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ changedAt: '2026-11-12T09:00:00.000Z' });
  });
});
