export type RegistrationStatus = 'started' | 'failed' | 'confirmed';

export type MerchantView = {
  canTakePayments: boolean;
  registration?: RegistrationStatus;
};
