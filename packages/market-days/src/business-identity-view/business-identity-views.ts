import { BusinessIdentityView } from './business-identity-view';

export abstract class BusinessIdentityViews {
  abstract findByVendor(vendorId: string): Promise<BusinessIdentityView | undefined>;
}
