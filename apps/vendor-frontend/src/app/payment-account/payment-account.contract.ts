import { describe, expect, it } from 'vitest';
import { PaymentAccountFacade } from './payment-account.facade';
import { PaymentAccountView } from './payment-account';
import { AccountPrefill } from './account-prefill';
import { RegistrationId } from './registration-id';
import { LegalIdentityView } from '../legal-identity/legal-identity';

export interface PaymentAccountUnderTest {
  paymentAccount: PaymentAccountFacade;
  loadAnswered(answer: PaymentAccountView): void;
  resumeAnswered(answer: PaymentAccountView): void;
  continueUnanswered(): void;
  connectUnanswered(): void;
  connectAgain(): void;
  openUnanswered(): void;
  openAgain(): void;
}

export const someLegalIdentity: LegalIdentityView = {
  siret: '73282932000074',
  legalName: 'Chez Marie SARL',
  street: '12 rue des Halles',
  codePostal: '92330',
  town: 'Sceaux',
  contactEmail: 'contact@chez-marie.fr',
  phone: '06 12 34 56 78',
  vatRegime: 'assujetti',
  vatNumber: 'FR44732829320',
  mediatorName: null,
  mediatorUrl: null,
  legalForm: 'SARL',
  shareCapital: '1000',
  registryCity: 'Nanterre',
  legalRepresentative: 'Marie Dupont',
};

export const somePrefill = new AccountPrefill(someLegalIdentity, 'Le Comptoir de Marie');

export const someRegistrationId = new RegistrationId('registration-1');

export function paymentAccountContract(name: string, create: () => PaymentAccountUnderTest): void {
  describe(`Payment account facade contract: ${name}`, () => {
    it('says the vendor cannot take payments before it loads', () => {
      const { paymentAccount } = create();

      expect(paymentAccount.canTakePayments()).toBe(false);
    });

    it('says the vendor can take payments once the api says so', () => {
      const { paymentAccount, loadAnswered } = create();

      loadAnswered({ canTakePayments: true, registration: 'confirmed', awaitingDetails: false });

      expect(paymentAccount.canTakePayments()).toBe(true);
    });

    it('says whether the account awaits the vendor once the api says so', () => {
      const { paymentAccount, loadAnswered } = create();
      loadAnswered({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });

      expect(paymentAccount.awaitingDetails()).toBe(true);
    });

    it('says no registration has started before it loads', () => {
      const { paymentAccount } = create();

      expect(paymentAccount.registration()).toBe('not-started');
    });

    it('says where the registration stands once the api says so', () => {
      const { paymentAccount, loadAnswered } = create();

      loadAnswered({ canTakePayments: false, registration: 'confirmed', awaitingDetails: false });

      expect(paymentAccount.registration()).toBe('confirmed');
    });

    it('says no connection to Stripe failed before one is tried', () => {
      const { paymentAccount } = create();

      expect(paymentAccount.connectionFailed()).toBe(false);
    });

    it('says the connection to Stripe failed once continuing goes unanswered', () => {
      const { paymentAccount, continueUnanswered } = create();

      continueUnanswered();

      expect(paymentAccount.connectionFailed()).toBe(true);
    });

    it('says the vendor is not connecting before they connect', () => {
      const { paymentAccount } = create();

      expect(paymentAccount.connecting()).toBe(false);
    });

    it('says the vendor is connecting once they connect', () => {
      const { paymentAccount } = create();

      paymentAccount.connect(somePrefill, someRegistrationId);

      expect(paymentAccount.connecting()).toBe(true);
    });

    it('says the vendor is connecting once a connection is resumed on an open registration', () => {
      const { paymentAccount, resumeAnswered } = create();

      resumeAnswered({ canTakePayments: false, registration: 'started', awaitingDetails: false });

      expect(paymentAccount.connecting()).toBe(true);
    });

    it('says the vendor is not connecting once a connection is resumed with no registration open', () => {
      const { paymentAccount, resumeAnswered } = create();

      resumeAnswered({ canTakePayments: false, registration: 'failed', awaitingDetails: false });

      expect(paymentAccount.connecting()).toBe(false);
      expect(paymentAccount.registration()).toBe('failed');
    });

    it('says the connection to Stripe failed once connecting goes unanswered', () => {
      const { paymentAccount, connectUnanswered } = create();

      connectUnanswered();

      expect(paymentAccount.connectionFailed()).toBe(true);
    });

    it('says the vendor is no longer connecting once connecting goes unanswered', () => {
      const { paymentAccount, connectUnanswered } = create();

      connectUnanswered();

      expect(paymentAccount.connecting()).toBe(false);
    });

    it('says no connection failed once the vendor connects again', () => {
      const { paymentAccount, connectUnanswered, connectAgain } = create();
      connectUnanswered();

      connectAgain();

      expect(paymentAccount.connectionFailed()).toBe(false);
    });

    it('says the vendor is opening Stripe once they open it', () => {
      const { paymentAccount } = create();

      paymentAccount.openStripe();

      expect(paymentAccount.openingStripe()).toBe(true);
    });

    it('says opening Stripe failed once opening it goes unanswered', () => {
      const { paymentAccount, openUnanswered } = create();

      openUnanswered();

      expect(paymentAccount.openingFailed()).toBe(true);
    });

    it('says opening Stripe has not failed once the vendor opens it again', () => {
      const { paymentAccount, openUnanswered, openAgain } = create();
      openUnanswered();

      openAgain();

      expect(paymentAccount.openingFailed()).toBe(false);
    });
  });
}
