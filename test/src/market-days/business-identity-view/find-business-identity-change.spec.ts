import { InMemoryBusinessIdentityViews } from '@market-miam/market-days';

class FindBusinessIdentityChange {
  constructor(readonly vendorId: string) {}
}

class FindBusinessIdentityChangeHandler {
  constructor(readonly views: InMemoryBusinessIdentityViews) {}

  async execute(query: FindBusinessIdentityChange): Promise<string | null> {
    return query.vendorId;
  }
}

describe('FindBusinessIdentityChange', () => {
  let views: InMemoryBusinessIdentityViews;
  let handler: FindBusinessIdentityChangeHandler;

  beforeEach(() => {
    views = new InMemoryBusinessIdentityViews();
    handler = new FindBusinessIdentityChangeHandler(views);
  });

  it('answers when the vendor’s business identity last changed', async () => {
    await views.recordIdentity('vendor-id', 'identity-a', '2026-11-12T09:00:00.000Z');

    expect(await handler.execute(new FindBusinessIdentityChange('vendor-id'))).toBe('2026-11-12T09:00:00.000Z');
  });
});
