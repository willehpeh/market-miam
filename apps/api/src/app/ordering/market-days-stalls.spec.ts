import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import type { Query } from '@nestjs/cqrs';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindStall, StallView } from '@market-miam/market-days';
import { VendorMarketDay } from '@market-miam/ordering';
import { MarketDaysStalls } from './market-days-stalls';

const DAY = VendorMarketDay.from({ vendorId: 'vendor-1', marketId: 'belleville', date: '2026-11-21' });

class StubQueryGateway implements QueryGateway {
  constructor(private readonly stall: StallView) {}

  async execute<R>(query: Query<R>): Promise<R> {
    return (isDeepStrictEqual(query, new FindStall('vendor-1', 'belleville')) ? this.stall : undefined) as R;
  }
}

const stallOf = (view: StallView) => new MarketDaysStalls(new StubQueryGateway(view)).on(DAY);

describe('Stalls, from Market Days', () => {
  it('names the stall as Market Days does, replies going to its legal contact', async () => {
    const stall = await stallOf({ name: 'Chez Marie', subdomain: 'chez-marie', market: 'Marché de Belleville', contactEmail: 'contact@chezmarie.test' });

    expect(stall.value()).toEqual({ name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' });
    expect(stall.subdomain().value()).toBe('chez-marie');
  });

  it('gives no reply address for a stall with no legal contact', async () => {
    const stall = await stallOf({ name: 'Chez Marie', subdomain: 'chez-marie', market: 'Marché de Belleville' });

    expect(stall.value()).toEqual({ name: 'Chez Marie', market: 'Marché de Belleville' });
  });
});
