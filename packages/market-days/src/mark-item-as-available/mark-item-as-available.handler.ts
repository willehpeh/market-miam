import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { MarkItemAsAvailable } from './mark-item-as-available';
import { MarketDayId, MarketDays } from '../market-day';
import { Catalogues, ItemId } from '../catalogue';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { Clock, LocalDate } from '@market-miam/common';

@CommandHandler(MarkItemAsAvailable)
export class MarkItemAsAvailableHandler implements ICommandHandler<MarkItemAsAvailable> {

  constructor(private readonly marketDays: MarketDays,
              private readonly catalogues: Catalogues,
              private readonly clock: Clock) {}

  async execute(command: MarkItemAsAvailable): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const id = new MarketDayId(new MarketId(command.marketId), new LocalDate(command.date));
    const itemId = new ItemId(command.itemId);

    const catalogue = await this.catalogues.forVendor(vendorId);
    catalogue.confirmSoldWhole(itemId);
    const marketDay = await this.marketDays.forVendorAtMarketOn(vendorId, id);
    marketDay.markItemAsAvailable(itemId, this.clock.now().inParis().time());

    await this.marketDays.save(marketDay, vendorId);
  }
}
