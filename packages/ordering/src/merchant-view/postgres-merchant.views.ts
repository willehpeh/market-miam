import { Queryable } from '@market-miam/event-sourcing';
import { VendorId } from '@market-miam/shared-kernel';
import { MerchantView, RegistrationStatus } from './merchant-view';
import { MerchantViews } from './merchant-views';
import { MerchantViewStore } from './merchant-view.store';

type MerchantViewRow = { can_take_payments: boolean; registration: RegistrationStatus; awaiting_details: boolean };

export class PostgresMerchantViews implements MerchantViews, MerchantViewStore {
  constructor(private readonly db: Queryable) {}

  async findByVendor(vendorId: VendorId): Promise<MerchantView | undefined> {
    const { rows } = await this.db.query<MerchantViewRow>(
      'SELECT can_take_payments, registration, awaiting_details FROM merchant_views WHERE vendor_id = $1',
      [vendorId.value()],
    );
    return rows[0] && { canTakePayments: rows[0].can_take_payments, registration: rows[0].registration, awaitingDetails: rows[0].awaiting_details };
  }

  async startRegistration(vendorId: string): Promise<void> {
    await this.recordRegistration(vendorId, 'started', false);
  }

  async failRegistration(vendorId: string): Promise<void> {
    await this.recordRegistration(vendorId, 'failed', false);
  }

  async confirmRegistration(vendorId: string): Promise<void> {
    await this.recordRegistration(vendorId, 'confirmed', true);
  }

  async enable(vendorId: string): Promise<void> {
    await this.recordCardPayments(vendorId, true);
  }

  async disable(vendorId: string): Promise<void> {
    await this.recordCardPayments(vendorId, false);
  }

  async provideDetails(vendorId: string): Promise<void> {
    await this.recordDetails(vendorId, false);
  }

  async awaitDetails(vendorId: string): Promise<void> {
    await this.recordDetails(vendorId, true);
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM merchant_views');
  }

  private async recordDetails(vendorId: string, awaitingDetails: boolean): Promise<void> {
    await this.db.query('UPDATE merchant_views SET awaiting_details = $2 WHERE vendor_id = $1', [vendorId, awaitingDetails]);
  }

  private async recordCardPayments(vendorId: string, canTakePayments: boolean): Promise<void> {
    await this.db.query(
      `INSERT INTO merchant_views (vendor_id, can_take_payments) VALUES ($1, $2)
       ON CONFLICT (vendor_id) DO UPDATE SET can_take_payments = EXCLUDED.can_take_payments`,
      [vendorId, canTakePayments],
    );
  }

  private async recordRegistration(vendorId: string, registration: RegistrationStatus, awaitingDetails: boolean): Promise<void> {
    await this.db.query(
      `INSERT INTO merchant_views (vendor_id, can_take_payments, registration, awaiting_details) VALUES ($1, false, $2, $3)
       ON CONFLICT (vendor_id) DO UPDATE SET can_take_payments = false, registration = EXCLUDED.registration, awaiting_details = EXCLUDED.awaiting_details`,
      [vendorId, registration, awaitingDetails],
    );
  }
}
