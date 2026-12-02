import { beforeEach, describe, expect, it } from 'vitest';
import { OnboardingFacade } from './onboarding.facade';

export interface OnboardingApiAnswers {
  failsTheRegistration(status: number): void;
  acceptsTheRegistration(): void;
  answersTheStorefront(): void;
}

export interface OnboardingUnderTest {
  onboarding: OnboardingFacade;
  api: OnboardingApiAnswers;
}

export function onboardingContract(name: string, create: () => OnboardingUnderTest): void {
  describe(`Onboarding facade contract: ${name}`, () => {
    let onboarding: OnboardingFacade;
    let api: OnboardingApiAnswers;

    beforeEach(() => {
      ({ onboarding, api } = create());
    });

    it('forgets the error as soon as the vendor retries', () => {
      api.failsTheRegistration(502);

      onboarding.retry();

      expect(onboarding.errorCode()).toBeUndefined();
      api.acceptsTheRegistration();
      api.answersTheStorefront();
    });
  });
}
