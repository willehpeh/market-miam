import { OrderToAnswer } from './order-to-answer';

export abstract class VendorEmails {
  abstract orderToAnswer(email: OrderToAnswer): Promise<void>;
}
