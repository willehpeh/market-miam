export type RegistrationStatus = 'started' | 'failed';

export type MerchantView = {
  canTakePayments: boolean;
  registration?: RegistrationStatus;
};
