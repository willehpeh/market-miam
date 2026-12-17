import { DataKey, DecryptionKey, ShreddedKey } from '@market-miam/event-sourcing';
import { VendorMarketDay } from '../order';

export class FoundMarketDayKeys {
  constructor(private readonly materials: ReadonlyMap<string, Buffer>) {}

  keyFor(day: VendorMarketDay): DecryptionKey {
    const material = this.materials.get(day.id());
    return material ? new DataKey(material) : new ShreddedKey();
  }
}
