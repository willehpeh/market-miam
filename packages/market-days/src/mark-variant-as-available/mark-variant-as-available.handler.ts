import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { Clock, LocalDate } from '@market-miam/common';
import { MarkVariantAsAvailable } from './mark-variant-as-available';
import { MarketDayId, MarketDays } from '../market-day';
import { Catalogues, ItemId, VariantId } from '../catalogue';

@CommandHandler(MarkVariantAsAvailable)
export class MarkVariantAsAvailableHandler implements ICommandHandler<MarkVariantAsAvailable> {

  constructor(private readonly marketDays: MarketDays,
              private readonly catalogues: Catalogues,
              private readonly clock: Clock) {}

  async execute(command: MarkVariantAsAvailable): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const id = new MarketDayId(new MarketId(command.marketId), new LocalDate(command.date));
    const itemId = new ItemId(command.itemId);
    const variantId = new VariantId(command.variantId);

    const catalogue = await this.catalogues.forVendor(vendorId);
    catalogue.confirmOffers(itemId, variantId);
    const marketDay = await this.marketDays.forVendorAtMarketOn(vendorId, id);
    marketDay.markVariantAsAvailable(itemId, variantId, this.clock.now().inParis().time());

    await this.marketDays.save(marketDay, vendorId);
  }
}
