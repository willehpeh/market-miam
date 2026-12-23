import { Command } from '@nestjs/cqrs';

type SetMarketDayMenuParams = {
  vendorId: string;
  itemIds: string[];
  leftOffVariantIds?: Record<string, string[]>;
  marketId: string;
  date: string;
};

export class SetMarketDayMenu extends Command<void> {
  readonly vendorId: string;
  readonly itemIds: string[];
  readonly leftOffVariantIds: Record<string, string[]>;
  readonly marketId: string;
  readonly date: string;

  constructor(params: SetMarketDayMenuParams) {
    super();
    this.vendorId = params.vendorId;
    this.itemIds = params.itemIds;
    this.leftOffVariantIds = params.leftOffVariantIds ?? {};
    this.marketId = params.marketId;
    this.date = params.date;
  }
}
