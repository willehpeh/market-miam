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

  async recordIdentity(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void> {
    await this.db.query(
      `INSERT INTO business_identity_views (vendor_id, identity_fingerprint, changed_at) VALUES ($1, $2, $3)
       ON CONFLICT (vendor_id) DO UPDATE SET identity_fingerprint = EXCLUDED.identity_fingerprint, changed_at = EXCLUDED.changed_at
       WHERE business_identity_views.identity_fingerprint IS DISTINCT FROM EXCLUDED.identity_fingerprint`,
      [vendorId, fingerprint, changedAt],
    );
  }

  async recordName(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void> {
    await this.db.query(
      `INSERT INTO business_identity_views (vendor_id, name_fingerprint, changed_at) VALUES ($1, $2, $3)
       ON CONFLICT (vendor_id) DO UPDATE SET name_fingerprint = EXCLUDED.name_fingerprint, changed_at = EXCLUDED.changed_at
       WHERE business_identity_views.name_fingerprint IS DISTINCT FROM EXCLUDED.name_fingerprint`,
      [vendorId, fingerprint, changedAt],
    );
  }

  async remove(vendorId: string): Promise<void> {
    await this.db.query('DELETE FROM business_identity_views WHERE vendor_id = $1', [vendorId]);
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM business_identity_views');
  }
}
