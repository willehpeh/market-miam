import { Queryable } from '@market-miam/event-sourcing';
import { MerchantView, RegistrationStatus } from './merchant-view';
import { MerchantViews } from './merchant-views';
import { MerchantViewStore } from './merchant-view.store';

type MerchantViewRow = { can_take_payments: boolean; registration: RegistrationStatus | null };

export class PostgresMerchantViews implements MerchantViews, MerchantViewStore {
  constructor(private readonly db: Queryable) {}

  async findByVendor(vendorId: string): Promise<MerchantView | undefined> {
    const { rows } = await this.db.query<MerchantViewRow>(
      'SELECT can_take_payments, registration FROM merchant_views WHERE vendor_id = $1',
      [vendorId],
    );
    const row = rows[0];
    return row && { canTakePayments: row.can_take_payments, ...(row.registration && { registration: row.registration }) };
  }

  async start(vendorId: string): Promise<void> {
    await this.recordRegistration(vendorId, 'started');
  }

  async fail(vendorId: string): Promise<void> {
    await this.recordRegistration(vendorId, 'failed');
  }

  async confirm(vendorId: string): Promise<void> {
    await this.recordRegistration(vendorId, 'confirmed');
  }

  async enable(vendorId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO merchant_views (vendor_id, can_take_payments) VALUES ($1, true)
       ON CONFLICT (vendor_id) DO UPDATE SET can_take_payments = true`,
      [vendorId],
    );
  }

  async disable(vendorId: string): Promise<void> {
    await this.recordCardPayments(vendorId, false);
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM merchant_views');
  }

  private async recordCardPayments(vendorId: string, canTakePayments: boolean): Promise<void> {
    await this.db.query(
      `INSERT INTO merchant_views (vendor_id, can_take_payments) VALUES ($1, $2)
       ON CONFLICT (vendor_id) DO UPDATE SET can_take_payments = EXCLUDED.can_take_payments, registration = NULL`,
      [vendorId, canTakePayments],
    );
  }

  private async recordRegistration(vendorId: string, registration: RegistrationStatus): Promise<void> {
    await this.db.query(
      `INSERT INTO merchant_views (vendor_id, can_take_payments, registration) VALUES ($1, false, $2)
       ON CONFLICT (vendor_id) DO UPDATE SET can_take_payments = false, registration = EXCLUDED.registration`,
      [vendorId, registration],
    );
  }
}
