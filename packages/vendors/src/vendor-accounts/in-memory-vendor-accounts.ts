import { VendorAccountRequestRefusedError } from './vendor-account-request-refused.error';
import { AccountOpening, Erasure, Invitation, VendorAccounts } from './vendor-accounts';
import { VendorAccountsUnreachableError } from './vendor-accounts-unreachable.error';

export type VendorAccount = { email: string; vendorId: string | null };

export class InMemoryVendorAccounts implements VendorAccounts {
  private readonly vendorIdByEmail: Map<string, string | null>;
  private failure?: Error;

  constructor(existing: VendorAccount[] = []) {
    this.vendorIdByEmail = new Map(existing.map(({ email, vendorId }) => [email, vendorId]));
  }

  refuseRequests(): void {
    this.failure = new VendorAccountRequestRefusedError();
  }

  goUnreachable(): void {
    this.failure = new VendorAccountsUnreachableError();
  }

  comeBack(): void {
    this.failure = undefined;
  }

  openFor({ vendorId, email }: Invitation): Promise<AccountOpening> {
    if (this.failure) {
      return Promise.reject(this.failure);
    }
    if (this.vendorIdByEmail.has(email) && this.vendorIdByEmail.get(email) !== vendorId) {
      return Promise.resolve('email-in-use');
    }
    this.vendorIdByEmail.set(email, vendorId);
    return Promise.resolve('open');
  }

  closeFor({ vendorId }: Erasure): Promise<void> {
    for (const [email, holder] of this.vendorIdByEmail) {
      if (holder === vendorId) {
        this.vendorIdByEmail.delete(email);
      }
    }
    return Promise.resolve();
  }

  all(): VendorAccount[] {
    return [...this.vendorIdByEmail].map(([email, vendorId]) => ({ email, vendorId }));
  }
}
