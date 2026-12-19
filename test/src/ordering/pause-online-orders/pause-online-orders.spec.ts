import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { InvalidPauseLengthError, OnlineOrdersPauses, PauseForMinutes, PauseLength, PauseOnlineOrders, PauseOnlineOrdersHandler, PauseUntilResumed } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';

describe('Pause Online Orders', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const pauseAt = (now: string, length: PauseLength) =>
    new PauseOnlineOrdersHandler(new OnlineOrdersPauses(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new PauseOnlineOrders('vendor-id', 'market-id', '2026-11-21', length));

  it('pauses online orders for the minutes given, recording the instant the pause ends', async () => {
    await pauseAt('2026-11-21T10:00:00.000Z', new PauseForMinutes(20));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: 'ordering-online-orders-pause/vendor-id/market-id/2026-11-21',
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

  it('pauses online orders until resumed, recording no end', async () => {
    await pauseAt('2026-11-21T10:00:00.000Z', new PauseUntilResumed());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'OnlineOrdersPaused',
        payload: { marketId: 'market-id', date: '2026-11-21', pausedAt: '2026-11-21T10:00:00.000Z' },
      }),
    ]);
  });

  it('refuses a pause of no minutes', () => {
    expect(() => new PauseForMinutes(0)).toThrow(InvalidPauseLengthError);
  });

  it('refuses a pause below zero', () => {
    expect(() => new PauseForMinutes(-20)).toThrow(InvalidPauseLengthError);
  });
});
