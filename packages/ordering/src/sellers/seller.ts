import { CustomerEmails, OrderEmail } from '../customer-emails';
import { Receipt } from '../order';

export interface Seller {
  issue(receipt: Receipt, order: OrderEmail, emails: CustomerEmails): Promise<void>;
}
