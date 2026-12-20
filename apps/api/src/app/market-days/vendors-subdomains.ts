import { Injectable } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { VendorSubdomains } from '@market-miam/market-days';
import { FindSubdomainOfVendor } from '@market-miam/vendors';
import { VendorId } from '@market-miam/shared-kernel';

@Injectable()
export class VendorsSubdomains implements VendorSubdomains {
  constructor(private readonly queries: QueryGateway) {}

  async isAssignedTo(vendorId: VendorId): Promise<boolean> {
    return (await this.queries.execute(new FindSubdomainOfVendor(vendorId.value()))) !== undefined;
  }
}
