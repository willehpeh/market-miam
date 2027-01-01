import { Option } from '@market-miam/common';
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import type { Query } from '@nestjs/cqrs';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindStall } from '@market-miam/market-days';
import { FindSubdomainOfVendor, FindVendorLegalIdentity } from '@market-miam/vendors';
import { VendorMarketDay } from '@market-miam/ordering';
import { UpstreamStalls } from './upstream-stalls';

const DAY = VendorMarketDay.from({ vendorId: 'vendor-1', marketId: 'belleville', date: '2026-11-21' });

class StubQueryGateway implements QueryGateway {
  private readonly answers: [unknown, unknown][];

  constructor(legalContact?: string) {
    this.answers = [
      [new FindStall('vendor-1', 'belleville'), { name: 'Chez Marie', market: 'Marché de Belleville' }],
      [new FindSubdomainOfVendor('vendor-1'), 'chez-marie'],
      [new FindVendorLegalIdentity('vendor-1'), Option.of(legalContact ? { contactEmail: legalContact } : undefined)],
    ];
  }

  async execute<R>(query: Query<R>): Promise<R> {
    return this.answers.find(([asked]) => isDeepStrictEqual(asked, query))?.[1] as R;
  }
}

const stallWith = (legalContact?: string) => new UpstreamStalls(new StubQueryGateway(legalContact)).on(DAY);

describe('Stalls, from Market Days and its vendor', () => {
  it('names the stall as Market Days does, at its vendor’s subdomain, replies going to its legal contact', async () => {
    const stall = await stallWith('contact@chezmarie.test');

    expect(stall.value()).toEqual({ name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' });
    expect(stall.subdomain().value()).toBe('chez-marie');
  });

  it('gives no reply address for a stall with no legal contact', async () => {
    const stall = await stallWith();

    expect(stall.value()).toEqual({ name: 'Chez Marie', market: 'Marché de Belleville' });
  });
});
