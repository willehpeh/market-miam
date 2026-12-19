import { OrderReceived } from './order-received';

export abstract class CustomerEmails {
  abstract orderReceived(email: OrderReceived): Promise<void>;
}
