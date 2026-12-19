import { OrderEnded } from './order-ended';
import { OrderReceived } from './order-received';

export abstract class CustomerEmails {
  abstract orderReceived(email: OrderReceived): Promise<void>;

  abstract orderEnded(email: OrderEnded): Promise<void>;
}
