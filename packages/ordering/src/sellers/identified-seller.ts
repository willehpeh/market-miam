import { CustomerEmails, OrderEmail, ReceiptIssued } from '../customer-emails';
import { Receipt } from '../order';
import { Seller } from './seller';

export type SellerSnapshot = { legalName: string; address: string; siret: string; vatNumber?: string };

export class IdentifiedSeller implements Seller {
  constructor(private readonly identity: SellerSnapshot) {}

  async issue(receipt: Receipt, order: OrderEmail, emails: CustomerEmails): Promise<void> {
    await emails.receiptIssued(new ReceiptIssued(order, this, receipt));
  }

  value(): SellerSnapshot {
    return { ...this.identity };
  }
}
