import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { RegistrationStatus, ServedPaymentAccount } from './payment-account';
import { AccountPrefill } from './account-prefill';
import { RegistrationId } from './registration-id';

export const LoadPaymentAccount = createAction('[Payment Account] Load Payment Account');
export const LoadPaymentAccountSuccess = createAction(
  '[Payment Account] Load Payment Account Success',
  props<{ account: ServedPaymentAccount }>(),
);

export const LoadPaymentAccountFailure = createAction('[Payment Account] Load Payment Account Failure');

export const ContinueOnStripe = createAction('[Payment Account] Continue On Stripe');
export const ContinueOnStripeFailure = createAction('[Payment Account] Continue On Stripe Failure');

export const Connect = createAction('[Payment Account] Connect', props<{ prefill: AccountPrefill; registrationId: RegistrationId }>());
export const ConnectFailure = createAction('[Payment Account] Connect Failure');

export interface PaymentAccountState {
  canTakePayments: boolean;
  registration: RegistrationStatus;
  connectionFailed: boolean;
  connecting: boolean;
  publishableKey: string;
}

export const initialState: PaymentAccountState = {
  canTakePayments: false,
  registration: 'not-started',
  connectionFailed: false,
  connecting: false,
  publishableKey: '',
};

export const paymentAccountFeature = createFeature({
  name: 'paymentAccount',
  reducer: createReducer(
    initialState,
    on(LoadPaymentAccountSuccess, (state, { account }) => ({
      ...state,
      canTakePayments: account.canTakePayments,
      registration: account.registration,
      publishableKey: account.publishableKey,
    })),
    on(ContinueOnStripe, (state) => ({ ...state, connectionFailed: false })),
    on(ContinueOnStripeFailure, (state) => ({ ...state, connectionFailed: true })),
    on(Connect, (state) => ({ ...state, connecting: true })),
    on(ConnectFailure, (state) => ({ ...state, connectionFailed: true })),
  ),
});
