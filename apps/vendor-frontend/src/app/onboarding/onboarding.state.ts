import { createAction, createFeature, createReducer, on } from '@ngrx/store';
import { RegisterVendorFailure } from '../vendor/vendor.actions';
import { LoadStorefrontFailure } from '../storefront/storefront.state';

export const RetryOnboarding = createAction('[Onboarding] Retry');

export interface OnboardingState {
  errorCode: number | undefined;
}

export const initialState: OnboardingState = {
  errorCode: undefined,
};

export const onboardingFeature = createFeature({
  name: 'onboarding',
  reducer: createReducer<OnboardingState>(
    initialState,
    on(RetryOnboarding, (): OnboardingState => ({ errorCode: undefined })),
    on(RegisterVendorFailure, LoadStorefrontFailure, (_state, { status }): OnboardingState => ({ errorCode: status })),
  ),
});
