import { OnlineOrdersPaused, OnlineOrdersResumed } from '@market-miam/ordering';

export const pauseStream = (): string => 'ordering-online-orders-pause/vendor-id/market-id/2026-11-21';

export const pausedUntilResumed = (): OnlineOrdersPaused => ({
  type: 'OnlineOrdersPaused',
  payload: { marketId: 'market-id', date: '2026-11-21', pausedAt: '2026-11-21T10:00:00.000Z' },
  version: 1,
});

export const pausedUntil = (until: string): OnlineOrdersPaused => ({
  type: 'OnlineOrdersPaused',
  payload: { marketId: 'market-id', date: '2026-11-21', pausedAt: '2026-11-21T10:00:00.000Z', until },
  version: 1,
});

export const resumed = (): OnlineOrdersResumed => ({
  type: 'OnlineOrdersResumed',
  payload: { marketId: 'market-id', date: '2026-11-21', resumedAt: '2026-11-21T10:05:00.000Z' },
  version: 1,
});
