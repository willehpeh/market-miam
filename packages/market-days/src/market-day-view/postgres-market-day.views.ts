import { Queryable } from '@market-miam/event-sourcing';
import { ItemOutcome } from '../market-day/events';
import { AvailabilityMark, BilanRecord, MarketDayClosure, MarketDayMenu, MarketDayRef, MarketDayView, OnlineOrdersPause, VariantAvailabilityMark } from './market-day-view';
import { MarketDayViews } from './market-day-views';
import { MarketDayViewStore } from './market-day-view.store';

type Row = { market_id: string; day: string; item_ids: string[]; sold_out: string[]; sold_out_variants: Record<string, string[]>; outcomes: Record<string, ItemOutcome>; closed: boolean; closed_at: string | null; paused: boolean; paused_until: string | null };

export class PostgresMarketDayViews implements MarketDayViews, MarketDayViewStore {
  constructor(private readonly db: Queryable) {}

  // Prefix scan on the primary key (vendor_id, day, market_id) — 0013 ordered it for
  // exactly this read: vendor_id equality, then a range over day, which ISO dates sort
  // correctly as text; the ORDER BY is the tail of the same key.
  async menusFor(vendorId: string, from: string, to: string): Promise<MarketDayView[]> {
    const { rows } = await this.db.query<Row>(
      `SELECT market_id, day, item_ids, sold_out, sold_out_variants, outcomes, closed, closed_at, paused, paused_until FROM market_day_views
       WHERE vendor_id = $1 AND day BETWEEN $2 AND $3
       ORDER BY day, market_id`,
      [vendorId, from, to],
    );
    return rows.map(row => ({
      marketId: row.market_id,
      date: row.day,
      itemIds: row.item_ids,
      soldOutItemIds: row.sold_out,
      soldOutVariantIds: row.sold_out_variants,
      outcomes: row.outcomes,
      closed: row.closed,
      closedAt: row.closed_at ?? undefined,
      pause: row.paused ? { until: row.paused_until ?? undefined } : undefined,
    }));
  }

  // The intersection keeps sold_out's own order, mirroring market-day.ts:24 — INTERSECT
  // would surrender it to the planner.
  async setMenu(menu: MarketDayMenu, vendorId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO market_day_views (vendor_id, market_id, day, item_ids, sold_out)
       VALUES ($1, $2, $3, $4, '{}')
       ON CONFLICT (vendor_id, market_id, day) DO UPDATE SET
         item_ids = EXCLUDED.item_ids,
         sold_out = ARRAY(SELECT id FROM unnest(market_day_views.sold_out) AS id WHERE id = ANY(EXCLUDED.item_ids)),
         sold_out_variants = COALESCE((SELECT jsonb_object_agg(key, value)
                                       FROM jsonb_each(market_day_views.sold_out_variants)
                                       WHERE key = ANY(EXCLUDED.item_ids)), '{}'::jsonb),
         outcomes = COALESCE((SELECT jsonb_object_agg(key, value)
                              FROM jsonb_each(market_day_views.outcomes)
                              WHERE key = ANY(EXCLUDED.item_ids)), '{}'::jsonb)`,
      [vendorId, menu.marketId, menu.date, menu.itemIds],
    );
  }

  // UPDATE, not upsert: a mark for a day nobody planned lands on no row, which is the
  // contract's answer — staying absent beats inventing a row with no menu.
  async markSoldOut(mark: AvailabilityMark, vendorId: string): Promise<void> {
    await this.db.query(
      `UPDATE market_day_views SET sold_out = array_append(sold_out, $4)
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3`,
      [vendorId, mark.marketId, mark.date, mark.itemId],
    );
  }

  async markAvailable(mark: AvailabilityMark, vendorId: string): Promise<void> {
    await this.db.query(
      `UPDATE market_day_views SET sold_out = array_remove(sold_out, $4)
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3`,
      [vendorId, mark.marketId, mark.date, mark.itemId],
    );
  }

  async markVariantSoldOut(mark: VariantAvailabilityMark, vendorId: string): Promise<void> {
    await this.db.query(
      `UPDATE market_day_views
       SET sold_out_variants = jsonb_set(sold_out_variants, ARRAY[$4::text], COALESCE(sold_out_variants -> $4::text, '[]'::jsonb) || to_jsonb($5::text))
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3`,
      [vendorId, mark.marketId, mark.date, mark.itemId, mark.variantId],
    );
  }

  async markVariantAvailable(mark: VariantAvailabilityMark, vendorId: string): Promise<void> {
    await this.db.query(
      `UPDATE market_day_views
       SET sold_out_variants = jsonb_set(sold_out_variants, ARRAY[$4::text], COALESCE(sold_out_variants -> $4::text, '[]'::jsonb) - $5::text)
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3`,
      [vendorId, mark.marketId, mark.date, mark.itemId, mark.variantId],
    );
  }

  // Assigned, not merged: the bilan replaces whatever stood before it (decision 72). UPDATE
  // rather than upsert for the availability marks' reason — the aggregate refuses an outcome
  // for an item the menu never planned, so a bilan with no row is only ever a replay
  // arriving out of order.
  async recordBilan(bilan: BilanRecord, vendorId: string): Promise<void> {
    await this.db.query(
      `UPDATE market_day_views SET outcomes = $4::jsonb
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3`,
      [vendorId, bilan.marketId, bilan.date, JSON.stringify(bilan.outcomes)],
    );
  }

  // Upsert, unlike the availability marks: closing a day nobody planned is a real thing a
  // vendor does — the *je ne peux pas venir* door — so the row starts here, menu-less. The
  // menu columns are left alone on conflict, so a close never disturbs a planned day.
  async close(closure: MarketDayClosure, vendorId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO market_day_views (vendor_id, market_id, day, item_ids, sold_out, closed, closed_at)
       VALUES ($1, $2, $3, '{}', '{}', true, $4)
       ON CONFLICT (vendor_id, market_id, day) DO UPDATE SET closed = true, closed_at = EXCLUDED.closed_at`,
      [vendorId, closure.marketId, closure.date, closure.time],
    );
  }

  // UPDATE, not upsert: nothing can be reopened that was never closed, so a reopen with no
  // row is only ever a replay reaching it out of order.
  async reopen(day: MarketDayRef, vendorId: string): Promise<void> {
    await this.db.query(
      `UPDATE market_day_views SET closed = false, closed_at = NULL, outcomes = '{}'::jsonb
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3`,
      [vendorId, day.marketId, day.date],
    );
  }

  async pause(pause: OnlineOrdersPause, vendorId: string): Promise<void> {
    await this.db.query(
      `UPDATE market_day_views SET paused = true, paused_until = $4
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3`,
      [vendorId, pause.marketId, pause.date, pause.until ?? null],
    );
  }

  async resume(day: MarketDayRef, vendorId: string): Promise<void> {
    await this.db.query(
      `UPDATE market_day_views SET paused = false, paused_until = NULL
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3`,
      [vendorId, day.marketId, day.date],
    );
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM market_day_views');
  }
}
