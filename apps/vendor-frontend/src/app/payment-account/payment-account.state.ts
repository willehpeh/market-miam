import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { PaymentAccountView, RegistrationStatus } from './payment-account';

export const LoadPaymentAccount = createAction('[Payment Account] Load Payment Account');
export const LoadPaymentAccountSuccess = createAction(
  '[Payment Account] Load Payment Account Success',
  props<{ account: PaymentAccountView }>(),
);

export const LoadPaymentAccountFailure = createAction('[Payment Account] Load Payment Account Failure');

export const ContinueOnStripe = createAction('[Payment Account] Continue On Stripe');

export interface PaymentAccountState {
  canTakePayments: boolean;
  registration: RegistrationStatus;
}

export const initialState: PaymentAccountState = {
  canTakePayments: false,
  registration: 'not-started',
};

export const paymentAccountFeature = createFeature({
  name: 'paymentAccount',
  reducer: createReducer(
    initialState,
    on(LoadPaymentAccountSuccess, (_, { account }) => ({
      canTakePayments: account.canTakePayments,
      registration: account.registration,
    })),
  ),
});
