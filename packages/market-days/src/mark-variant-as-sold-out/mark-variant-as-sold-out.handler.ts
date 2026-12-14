import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { Clock, LocalDate } from '@market-miam/common';
import { MarkVariantAsSoldOut } from './mark-variant-as-sold-out';
import { MarketDayId, MarketDays } from '../market-day';
import { Catalogues, ItemId, VariantId } from '../catalogue';

@CommandHandler(MarkVariantAsSoldOut)
export class MarkVariantAsSoldOutHandler implements ICommandHandler<MarkVariantAsSoldOut> {

  constructor(private readonly marketDays: MarketDays,
              private readonly catalogues: Catalogues,
              private readonly clock: Clock) {}

  async execute(command: MarkVariantAsSoldOut): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const id = new MarketDayId(new MarketId(command.marketId), new LocalDate(command.date));

    const marketDay = await this.marketDays.forVendorAtMarketOn(vendorId, id);
    marketDay.markVariantAsSoldOut(new ItemId(command.itemId), new VariantId(command.variantId), this.clock.now().inParis().time());

    await this.marketDays.save(marketDay, vendorId);
  }
}
