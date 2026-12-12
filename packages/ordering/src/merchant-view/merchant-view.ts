export type RegistrationStatus = 'not-started' | 'started' | 'failed' | 'confirmed';

export type MerchantView = {
  canTakePayments: boolean;
  registration?: RegistrationStatus;
};
