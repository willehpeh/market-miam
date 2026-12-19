import { Clock } from '@market-miam/common';
import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';

class PauseOnlineOrders {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly minutes: number,
  ) {}
}

class PauseOnlineOrdersHandler {
  constructor(
    readonly vendorEvents: VendorScopedEvents,
    readonly clock: Clock,
  ) {}

  async execute(command: PauseOnlineOrders): Promise<void> {
    void command;
  }
}

describe('Pause Online Orders', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const pauseAt = (now: string, minutes: number) =>
    new PauseOnlineOrdersHandler(new VendorScopedEvents(store), clockAt('2026-11-21', now))
      .execute(new PauseOnlineOrders('vendor-id', 'market-id', '2026-11-21', minutes));

  it('pauses online orders for the minutes given, recording the instant the pause ends', async () => {
    await pauseAt('2026-11-21T10:00:00.000Z', 20);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: 'ordering-order-taking/vendor-id/market-id/2026-11-21',
        type: 'OnlineOrdersPaused',
        payload: {
          marketId: 'market-id',
          date: '2026-11-21',
          pausedAt: '2026-11-21T10:00:00.000Z',
          until: '2026-11-21T10:20:00.000Z',
        },
        metadata: expect.objectContaining({ vendorId: 'vendor-id' }),
      }),
    ]);
  });
});
