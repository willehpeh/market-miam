import { Injectable } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { ErasedSeller, IdentifiedSeller, Seller, Sellers } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';
import { FindLegalNotice } from '@market-miam/vendors';

@Injectable()
export class UpstreamSellers implements Sellers {
  constructor(private readonly queries: QueryGateway) {}

  async of(vendorId: VendorId): Promise<Seller> {
    const notice = await this.queries.execute(new FindLegalNotice(vendorId.value()));
    if (notice === undefined) {
      return new ErasedSeller();
    }
    const { legalName, address, siret, vatNumber } = notice;
    return new IdentifiedSeller({ legalName, address, siret, vatNumber: vatNumber ?? undefined });
  }
}
