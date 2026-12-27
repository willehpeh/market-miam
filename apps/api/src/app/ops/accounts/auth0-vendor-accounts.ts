import { AccountOpening, Erasure, Invitation, VendorAccounts } from '@market-miam/vendors';
import { Auth0Users } from './auth0-users';

const PASSWORDLESS_EMAIL = 'email';

export class Auth0VendorAccounts implements VendorAccounts {
  constructor(private readonly users: Auth0Users) {
  }

  async openFor({ vendorId, email }: Invitation): Promise<AccountOpening> {
    switch (await this.users.create({ connection: PASSWORDLESS_EMAIL, email, app_metadata: { vendorId } })) {
      case 'created':
        return 'open';
      case 'address-refused':
        return 'email-refused';
      case 'already-exists':
        return (await this.isThisVendors(email, vendorId)) ? 'open' : 'email-in-use';
    }
  }

  async closeFor({ vendorId }: Erasure): Promise<void> {
    for (const { user_id } of await this.users.withVendorId(vendorId)) {
      await this.users.delete(user_id);
    }
  }

  private async isThisVendors(email: string, vendorId: string): Promise<boolean> {
    return (await this.users.withEmail(email)).some((user) => user.app_metadata?.vendorId === vendorId);
  }
}
