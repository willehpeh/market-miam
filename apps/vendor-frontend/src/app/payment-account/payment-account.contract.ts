import { describe, expect, it } from 'vitest';
import { PaymentAccountFacade } from './payment-account.facade';
import { PaymentAccountView } from './payment-account';

export interface PaymentAccountUnderTest {
  paymentAccount: PaymentAccountFacade;
  loadAnswered(answer: PaymentAccountView): void;
}

export function paymentAccountContract(name: string, create: () => PaymentAccountUnderTest): void {
  describe(`Payment account facade contract: ${name}`, () => {
    it('says the vendor cannot take payments before it loads', () => {
      const { paymentAccount } = create();

      expect(paymentAccount.canTakePayments()).toBe(false);
    });

    it('says the vendor can take payments once the api says so', () => {
      const { paymentAccount, loadAnswered } = create();

      loadAnswered({ canTakePayments: true, registration: 'confirmed' });

      expect(paymentAccount.canTakePayments()).toBe(true);
    });

    it('says no registration has started before it loads', () => {
      const { paymentAccount } = create();

      expect(paymentAccount.registration()).toBe('not-started');
    });

    it('says where the registration stands once the api says so', () => {
      const { paymentAccount, loadAnswered } = create();

      loadAnswered({ canTakePayments: false, registration: 'confirmed' });

      expect(paymentAccount.registration()).toBe('confirmed');
    });
  });
}
