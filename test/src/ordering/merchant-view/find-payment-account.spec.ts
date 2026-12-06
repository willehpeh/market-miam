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

  it('says the vendor cannot take payments before they have an account', async () => {
    expect(await handler.execute(new FindPaymentAccount('vendor-id'))).toEqual({ canTakePayments: false });
  });
});
