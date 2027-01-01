import { EmptyValueError } from '@market-miam/common';
import { FindPaymentAccount, FindPaymentAccountHandler, InMemoryMerchantViews } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';

describe('FindPaymentAccount', () => {
  let views: InMemoryMerchantViews;
  let handler: FindPaymentAccountHandler;

  beforeEach(() => {
    views = new InMemoryMerchantViews();
    handler = new FindPaymentAccountHandler(views);
  });

  const openedFor = async (vendorId: string): Promise<void> => {
    await views.startRegistration(new VendorId(vendorId));
    await views.confirmRegistration(new VendorId(vendorId));
  };

  it('says the vendor can take payments while their account takes card payments', async () => {
    await openedFor('vendor-id');
    await views.enable(new VendorId('vendor-id'));

    expect(await handler.execute(new FindPaymentAccount('vendor-id'))).toEqual({ canTakePayments: true, registration: 'confirmed', awaitingDetails: true });
  });

  it('says the vendor has not started a registration before they start one', async () => {
    expect(await handler.execute(new FindPaymentAccount('vendor-id'))).toEqual({
      canTakePayments: false,
      registration: 'not-started',
      awaitingDetails: false,
    });
  });

  it('says the vendor cannot take payments once their account is disabled', async () => {
    await openedFor('vendor-id');
    await views.enable(new VendorId('vendor-id'));
    await views.disable(new VendorId('vendor-id'));

    expect(await handler.execute(new FindPaymentAccount('vendor-id'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
  });

  it('refuses a vendor with no ID', async () => {
    await expect(handler.execute(new FindPaymentAccount(''))).rejects.toThrow(EmptyValueError);
  });
});
