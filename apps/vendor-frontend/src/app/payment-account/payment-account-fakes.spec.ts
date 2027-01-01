import { paymentAccountContract, somePrefill, someRegistrationId } from './payment-account.contract';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';

paymentAccountContract('the fake', () => {
  const paymentAccount = new FakePaymentAccountFacade();
  return {
    paymentAccount,
    loadAnswered: (answer) => {
      paymentAccount.answering(answer);
      paymentAccount.load();
    },
    resumeAnswered: (answer) => {
      paymentAccount.answering(answer);
      paymentAccount.resumeConnection();
    },
    continueUnanswered: () => {
      paymentAccount.goUnreachable();
      paymentAccount.continueOnStripe();
    },
    connectUnanswered: () => {
      paymentAccount.goUnreachable();
      paymentAccount.connect(somePrefill, someRegistrationId);
    },
    connectAgain: () => {
      paymentAccount.comeBack();
      paymentAccount.connect(somePrefill, someRegistrationId);
    },
    openUnanswered: () => {
      paymentAccount.goUnreachable();
      paymentAccount.openStripe();
    },
    openAgain: () => {
      paymentAccount.comeBack();
      paymentAccount.openStripe();
    },
  };
});
