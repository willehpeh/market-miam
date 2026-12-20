import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { VendorId } from '@market-miam/shared-kernel';
import { PublishStorefront } from './publish-storefront';
import { StorefrontPublication } from './storefront-publication';
import { Storefronts } from '../storefront';
import { Catalogues } from '../catalogue';
import { Calendars } from '../calendar';
import { VendorLegalIdentities } from '../vendor-legal-identities';
import { VendorSubdomains } from '../vendor-subdomains';

@CommandHandler(PublishStorefront)
export class PublishStorefrontHandler implements ICommandHandler<PublishStorefront> {
  constructor(
    private readonly storefronts: Storefronts,
    private readonly catalogues: Catalogues,
    private readonly calendars: Calendars,
    private readonly legalIdentities: VendorLegalIdentities,
    private readonly subdomains: VendorSubdomains,
    private readonly publication: StorefrontPublication,
  ) {}

  async execute(command: PublishStorefront): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const storefront = await this.storefronts.forVendor(vendorId);
    const catalogue = await this.catalogues.forVendor(vendorId);
    const calendar = await this.calendars.forVendor(vendorId);
    const hasCompleteLegalIdentity = await this.legalIdentities.isCompleteFor(vendorId);
    const hasSubdomain = await this.subdomains.isAssignedTo(vendorId);
    this.publication.publish(storefront, catalogue, calendar, hasCompleteLegalIdentity, hasSubdomain);
    await this.storefronts.save(storefront, vendorId);
  }
}
