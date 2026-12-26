import { SignInAddress } from '@market-miam/common';

export interface Account {
  readonly email: string | null;
  readonly vendorId: string | null;
}

export abstract class Accounts {
  abstract all(): Promise<Account[]>;
  abstract anySignsInAt(address: SignInAddress): Promise<boolean>;
}
