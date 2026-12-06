import { createAction, createFeature, createReducer, on, props } from '@ngrx/store';
import { PaymentAccountView } from './payment-account';

export const LoadPaymentAccount = createAction('[Payment Account] Load Payment Account');
export const LoadPaymentAccountSuccess = createAction(
  '[Payment Account] Load Payment Account Success',
  props<{ account: PaymentAccountView }>(),
);

export const LoadPaymentAccountFailure = createAction('[Payment Account] Load Payment Account Failure');

export interface PaymentAccountState {
  canTakePayments: boolean;
}

export const initialState: PaymentAccountState = {
  canTakePayments: false,
};

export const paymentAccountFeature = createFeature({
  name: 'paymentAccount',
  reducer: createReducer(
    initialState,
    on(LoadPaymentAccountSuccess, (_, { account }) => ({ canTakePayments: account.canTakePayments })),
  ),
});
