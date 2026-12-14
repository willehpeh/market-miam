import { AvailabilityMark, BilanRecord, MarketDayClosure, MarketDayMenu, MarketDayRef, MarketDayView, OnlineOrdersPause, VariantAvailabilityMark } from './market-day-view';
import { MarketDayViews } from './market-day-views';
import { MarketDayViewStore } from './market-day-view.store';

export class InMemoryMarketDayViews implements MarketDayViews, MarketDayViewStore {
  private readonly menus = new Map<string, Map<string, MarketDayView>>();

  // Copied both ways: the store must not share array identity with writers or readers,
  // or a caller mutating its menu would silently mutate the store.
  async setMenu(menu: MarketDayMenu, vendorId: string): Promise<void> {
    const forVendor = this.menus.get(vendorId) ?? new Map<string, MarketDayView>();
    const existing = forVendor.get(this.keyOf(menu));
    const soldOut = existing?.soldOutItemIds.filter(id => menu.itemIds.includes(id)) ?? [];
    const outcomes = Object.fromEntries(
      Object.entries(existing?.outcomes ?? {}).filter(([itemId]) => menu.itemIds.includes(itemId)),
    );
    forVendor.set(this.keyOf(menu), this.copyOf(
      { ...menu, soldOutItemIds: soldOut, soldOutVariantIds: Object.fromEntries(
        Object.entries(existing?.soldOutVariantIds ?? {}).filter(([itemId]) => menu.itemIds.includes(itemId)),
      ), outcomes, closed: existing?.closed ?? false, closedAt: existing?.closedAt, pause: existing?.pause },
    ));
    this.menus.set(vendorId, forVendor);
  }

  async markSoldOut(mark: AvailabilityMark, vendorId: string): Promise<void> {
    const day = this.menus.get(vendorId)?.get(this.keyOf(mark));
    if (day) {
      day.soldOutItemIds = [...day.soldOutItemIds, mark.itemId];
    }
  }

  async markAvailable(mark: AvailabilityMark, vendorId: string): Promise<void> {
    const day = this.menus.get(vendorId)?.get(this.keyOf(mark));
    if (day) {
      day.soldOutItemIds = day.soldOutItemIds.filter(itemId => itemId !== mark.itemId);
    }
  }

  async markVariantSoldOut(mark: VariantAvailabilityMark, vendorId: string): Promise<void> {
    const day = this.menus.get(vendorId)?.get(this.keyOf(mark));
    if (day) {
      day.soldOutVariantIds = { ...day.soldOutVariantIds, [mark.itemId]: [...day.soldOutVariantIds[mark.itemId] ?? [], mark.variantId] };
    }
  }

  async markVariantAvailable(mark: VariantAvailabilityMark, vendorId: string): Promise<void> {
    const day = this.menus.get(vendorId)?.get(this.keyOf(mark));
    if (day) {
      day.soldOutVariantIds = { ...day.soldOutVariantIds, [mark.itemId]: (day.soldOutVariantIds[mark.itemId] ?? []).filter(variantId => variantId !== mark.variantId) };
    }
  }

  // Replaces rather than merges: the bilan is set whole (decision 72), so a submit that
  // drops a line drops it here too.
  async recordBilan(bilan: BilanRecord, vendorId: string): Promise<void> {
    const day = this.menus.get(vendorId)?.get(this.keyOf(bilan));
    if (day) {
      day.outcomes = { ...bilan.outcomes };
    }
  }

  // Upsert, unlike the availability marks: closing a day nobody planned is a real thing a
  // vendor does — the *je ne peux pas venir* door — so the row starts here, menu-less.
  async close(closure: MarketDayClosure, vendorId: string): Promise<void> {
    const forVendor = this.menus.get(vendorId) ?? new Map<string, MarketDayView>();
    const row = forVendor.get(this.keyOf(closure))
      ?? { marketId: closure.marketId, date: closure.date, itemIds: [], soldOutItemIds: [], soldOutVariantIds: {}, outcomes: {}, closed: false };
    forVendor.set(this.keyOf(closure), { ...row, closed: true, closedAt: closure.time });
    this.menus.set(vendorId, forVendor);
  }

  async reopen(day: MarketDayRef, vendorId: string): Promise<void> {
    const row = this.menus.get(vendorId)?.get(this.keyOf(day));
    if (row) {
      row.closed = false;
      row.closedAt = undefined;
      // Decision 30: the day kept going, so every judgment made about it is stale.
      row.outcomes = {};
    }
  }

  async pause(pause: OnlineOrdersPause, vendorId: string): Promise<void> {
    const row = this.menus.get(vendorId)?.get(this.keyOf(pause));
    if (row) {
      row.pause = { until: pause.until };
    }
  }

  async resume(day: MarketDayRef, vendorId: string): Promise<void> {
    const row = this.menus.get(vendorId)?.get(this.keyOf(day));
    if (row) {
      row.pause = undefined;
    }
  }

  async clear(): Promise<void> {
    this.menus.clear();
  }

  async menusFor(vendorId: string, from: string, to: string): Promise<MarketDayView[]> {
    return [...this.menus.get(vendorId)?.values() ?? []]
      .filter(menu => from <= menu.date && menu.date <= to)
      .map(menu => this.copyOf(menu))
      .sort((a, b) => a.date.localeCompare(b.date) || a.marketId.localeCompare(b.marketId));
  }

  private keyOf(day: { marketId: string; date: string }): string {
    return `${day.marketId}|${day.date}`;
  }

  private copyOf(menu: MarketDayView): MarketDayView {
    return { ...menu, itemIds: [...menu.itemIds], soldOutItemIds: [...menu.soldOutItemIds], soldOutVariantIds: { ...menu.soldOutVariantIds }, outcomes: { ...menu.outcomes }, pause: menu.pause && { ...menu.pause } };
  }
}
