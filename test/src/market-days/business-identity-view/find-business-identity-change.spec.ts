import { FindBusinessIdentityChange, FindBusinessIdentityChangeHandler, InMemoryBusinessIdentityViews } from '@market-miam/market-days';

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

  it('answers no time for a vendor who has given no business identity', async () => {
    expect(await handler.execute(new FindBusinessIdentityChange('vendor-id'))).toBeNull();
  });
});
