import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { RegistrationStatus, ServedPaymentAccount } from './payment-account';
import { AccountDetails } from './account-prefill';

export const LoadPaymentAccount = createAction('[Payment Account] Load Payment Account');
export const LoadPaymentAccountSuccess = createAction(
  '[Payment Account] Load Payment Account Success',
  props<{ account: ServedPaymentAccount }>(),
);

export const LoadPaymentAccountFailure = createAction('[Payment Account] Load Payment Account Failure');

export const ResumeConnection = createAction('[Payment Account] Resume Connection');
export const ConnectionResumed = createAction('[Payment Account] Connection Resumed');

export const ConnectionTakingLonger = createAction('[Payment Account] Connection Taking Longer');

export const ContinueOnStripe = createAction('[Payment Account] Continue On Stripe');
export const ContinueOnStripeFailure = createAction('[Payment Account] Continue On Stripe Failure');

export const OpenStripe = createAction('[Payment Account] Open Stripe');
export const OpenStripeFailure = createAction('[Payment Account] Open Stripe Failure');

export const Connect = createAction('[Payment Account] Connect', props<{ details: AccountDetails; registrationId: string }>());
export const ConnectFailure = createAction('[Payment Account] Connect Failure');

export interface PaymentAccountState {
  canTakePayments: boolean;
  registration: RegistrationStatus;
  awaitingDetails: boolean;
  connectionFailed: boolean;
  connecting: boolean;
  takingLonger: boolean;
  openingStripe: boolean;
  openingFailed: boolean;
  publishableKey: string;
}

export const initialState: PaymentAccountState = {
  canTakePayments: false,
  registration: 'not-started',
  awaitingDetails: false,
  connectionFailed: false,
  connecting: false,
  takingLonger: false,
  openingStripe: false,
  openingFailed: false,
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
      awaitingDetails: account.awaitingDetails,
      publishableKey: account.publishableKey,
    })),
    on(ContinueOnStripe, (state) => ({ ...state, connectionFailed: false })),
    on(ContinueOnStripeFailure, (state) => ({ ...state, connectionFailed: true })),
    on(Connect, (state) => ({ ...state, connecting: true, connectionFailed: false, takingLonger: false })),
    on(ConnectionTakingLonger, (state) => ({ ...state, takingLonger: true })),
    on(ConnectionResumed, (state) => ({ ...state, connecting: true })),
    on(ConnectFailure, (state) => ({ ...state, connectionFailed: true, connecting: false })),
    on(OpenStripe, (state) => ({ ...state, openingStripe: true, openingFailed: false })),
    on(OpenStripeFailure, (state) => ({ ...state, openingFailed: true })),
  ),
});
