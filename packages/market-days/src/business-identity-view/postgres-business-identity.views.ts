import { Queryable } from '@market-miam/event-sourcing';
import { BusinessIdentityView } from './business-identity-view';
import { BusinessIdentityViews } from './business-identity-views';
import { BusinessIdentityViewStore } from './business-identity-view.store';

export class PostgresBusinessIdentityViews implements BusinessIdentityViews, BusinessIdentityViewStore {
  constructor(private readonly db: Queryable) {}

  async findByVendor(vendorId: string): Promise<BusinessIdentityView | undefined> {
    const { rows } = await this.db.query<{ changed_at: string | null }>(
      'SELECT changed_at FROM business_identity_views WHERE vendor_id = $1',
      [vendorId],
    );
    return rows[0] && { changedAt: rows[0].changed_at };
  }

  recordIdentity(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void> {
    return this.record(vendorId, 'identity_fingerprint', fingerprint, changedAt);
  }

  recordName(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void> {
    return this.record(vendorId, 'name_fingerprint', fingerprint, changedAt);
  }

  async remove(vendorId: string): Promise<void> {
    await this.db.query('DELETE FROM business_identity_views WHERE vendor_id = $1', [vendorId]);
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM business_identity_views');
  }

  private async record(vendorId: string, column: 'identity_fingerprint' | 'name_fingerprint', fingerprint: string, changedAt: string | null): Promise<void> {
    await this.db.query(
      `INSERT INTO business_identity_views (vendor_id, ${column}, changed_at) VALUES ($1, $2, $3)
       ON CONFLICT (vendor_id) DO UPDATE SET ${column} = EXCLUDED.${column}, changed_at = EXCLUDED.changed_at
       WHERE business_identity_views.${column} IS DISTINCT FROM EXCLUDED.${column}`,
      [vendorId, fingerprint, changedAt],
    );
  }
}
