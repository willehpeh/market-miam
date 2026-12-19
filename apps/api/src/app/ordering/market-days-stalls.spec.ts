import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import type { Query } from '@nestjs/cqrs';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindMarketDay, FindVendorLegalIdentity, FindVendorStorefront } from '@market-miam/market-days';
import { VendorMarketDay } from '@market-miam/ordering';
import { MarketDaysStalls } from './market-days-stalls';

const DAY = VendorMarketDay.from({ vendorId: 'vendor-1', marketId: 'belleville', date: '2026-11-21' });

class StubQueryGateway implements QueryGateway {
  constructor(private readonly answers: [Query<unknown>, unknown][]) {}

  async execute<R>(query: Query<R>): Promise<R> {
    return this.answers.find(([asked]) => isDeepStrictEqual(asked, query))?.[1] as R;
  }
}

const answering = (legalIdentity?: object) =>
  new StubQueryGateway([
    [new FindVendorStorefront('vendor-1'), { name: 'Chez Marie', subdomain: 'chez-marie' }],
    [new FindMarketDay('vendor-1', 'belleville', '2026-11-21'), { market: { name: 'Marché de Belleville' } }],
    [new FindVendorLegalIdentity('vendor-1'), legalIdentity],
  ]);

describe('Stalls, from Market Days', () => {
  it('names the stall after its storefront, at its market, replies going to the contact of its mentions légales', async () => {
    const stall = await new MarketDaysStalls(answering({ contactEmail: 'contact@chezmarie.test' })).on(DAY);

    expect(stall.value()).toEqual({ name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' });
    expect(stall.subdomain().value()).toBe('chez-marie');
  });
});
