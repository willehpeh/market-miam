import { createAction, props } from '@ngrx/store';
import { RefusalReason, UnsentCause } from './ordering';

export const LoadOrdering = createAction('[Ordering] Load Ordering', props<{ subdomain: string }>());
export const LoadOrderingSuccess = createAction('[Ordering] Load Ordering Success', props<{ canTakePayments: boolean }>());
export const LoadOrderingFailure = createAction('[Ordering] Load Ordering Failure');
export const CheckOut = createAction('[Ordering] Check Out', props<{ customerName?: string }>());
export const CheckoutOpened = createAction('[Ordering] Checkout Opened', props<{ url: string }>());
export const CheckoutFailed = createAction('[Ordering] Checkout Failed', props<{ refused: RefusalReason | null; unsentBecause: UnsentCause | null }>());
