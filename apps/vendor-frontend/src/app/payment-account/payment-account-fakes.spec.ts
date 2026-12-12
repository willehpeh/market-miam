import { ConnectingFacade, paymentAccountContract } from './payment-account.contract';
import { FakePaymentAccountFacade } from './fake.payment-account.facade';

paymentAccountContract('the fake', () => {
  const paymentAccount = new FakePaymentAccountFacade();
  return {
    paymentAccount: paymentAccount as unknown as ConnectingFacade,
    loadAnswered: (answer) => {
      paymentAccount.answering(answer);
      paymentAccount.load();
    },
    continueUnanswered: () => {
      paymentAccount.goUnreachable();
      paymentAccount.continueOnStripe();
    },
  };
});
