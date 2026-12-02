import { beforeEach, describe, expect, it } from 'vitest';
import { OnboardingFacade } from './onboarding.facade';

export interface OnboardingApiAnswers {
  failsTheRegistration(status: number): void;
  acceptsTheRegistration(): void;
  failsTheStorefront(status: number): void;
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

    it('reports the status of a registration that fails', () => {
      api.failsTheRegistration(502);

      expect(onboarding.errorCode()).toBe(502);
    });

    it('reports the status of a storefront that fails to load', () => {
      api.acceptsTheRegistration();
      api.failsTheStorefront(500);

      expect(onboarding.errorCode()).toBe(500);
    });

    it('reports no error once the storefront arrives', () => {
      api.acceptsTheRegistration();
      api.answersTheStorefront();

      expect(onboarding.errorCode()).toBeUndefined();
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
