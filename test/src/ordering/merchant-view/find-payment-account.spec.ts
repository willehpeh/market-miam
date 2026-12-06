import { FindPaymentAccount, FindPaymentAccountHandler, InMemoryMerchantViews } from '@market-miam/ordering';

describe('FindPaymentAccount', () => {
  let views: InMemoryMerchantViews;
  let handler: FindPaymentAccountHandler;

  beforeEach(() => {
    views = new InMemoryMerchantViews();
    handler = new FindPaymentAccountHandler(views);
  });

  it('says the vendor can take payments while their account takes card payments', async () => {
    await views.enable('vendor-id');

    expect(await handler.execute(new FindPaymentAccount('vendor-id'))).toEqual({ canTakePayments: true });
  });

  it.each<[string, () => Promise<void>]>([
    ['before they have an account', async () => undefined],
    ['once their account is disabled', () => views.enable('vendor-id').then(() => views.disable('vendor-id'))],
  ])('says the vendor cannot take payments %s', async (_, arrange) => {
    await arrange();

    expect(await handler.execute(new FindPaymentAccount('vendor-id'))).toEqual({ canTakePayments: false });
  });
});
