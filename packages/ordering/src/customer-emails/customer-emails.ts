import { OrderEnded } from './order-ended';
import { OrderHandedOverWithoutCode } from './order-handed-over-without-code';
import { OrderLeftUncollected } from './order-left-uncollected';
import { OrderPaid } from './order-paid';
import { OrderReceived } from './order-received';
import { OrderRefunded } from './order-refunded';
import { ReceiptIssued } from './receipt-issued';
import { RefundMade } from './refund-made';

export abstract class CustomerEmails {
  abstract orderReceived(email: OrderReceived): Promise<void>;

  abstract orderEnded(email: OrderEnded): Promise<void>;

  abstract orderPaid(email: OrderPaid): Promise<void>;

  abstract orderHandedOverWithoutCode(email: OrderHandedOverWithoutCode): Promise<void>;

  abstract orderLeftUncollected(email: OrderLeftUncollected): Promise<void>;

  abstract orderRefunded(email: OrderRefunded): Promise<void>;

  abstract refundMade(email: RefundMade): Promise<void>;

  abstract receiptIssued(email: ReceiptIssued): Promise<void>;
}
