import { Injectable } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindVatRegimeOfVendor, HasCompleteLegalIdentity, VatRegime, VendorLegalIdentities } from '@market-miam/market-days';
import { VendorId } from '@market-miam/shared-kernel';

@Injectable()
export class VendorsLegalIdentities implements VendorLegalIdentities {
  constructor(private readonly queries: QueryGateway) {}

  isCompleteFor(vendorId: VendorId): Promise<boolean> {
    return this.queries.execute(new HasCompleteLegalIdentity(vendorId.value()));
  }

  async vatRegimeOf(vendorId: VendorId): Promise<VatRegime> {
    return new VatRegime(await this.queries.execute(new FindVatRegimeOfVendor(vendorId.value())));
  }
}
