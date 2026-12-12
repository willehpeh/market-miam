export type RegistrationStatus = 'not-started' | 'started' | 'failed' | 'confirmed';

export type MerchantView = {
  canTakePayments: boolean;
  registration: RegistrationStatus;
  awaitingDetails: boolean;
};

export const unregisteredMerchant: MerchantView = { canTakePayments: false, registration: 'not-started', awaitingDetails: false };
