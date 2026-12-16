import { TestingModuleBuilder } from '@nestjs/testing';
import { Subject } from 'rxjs';
import { SHRED_SWEEP_TICKS } from '../market-days/shred-sweep';
import { CUSTOMER_DETAILS_SWEEP_TICKS } from '../ordering/customer-details-sweep';
import { UNANSWERED_ORDERS_SWEEP_TICKS } from '../ordering/unanswered-orders-sweep';
import { UNCOLLECTED_ORDERS_SWEEP_TICKS } from '../ordering/uncollected-orders-sweep';

export class SweepsByHand {
  private readonly unansweredOrders = new Subject<void>();
  private readonly uncollectedOrders = new Subject<void>();
  private readonly customerDetails = new Subject<void>();
  private readonly dueKeys = new Subject<void>();

  driveIn(builder: TestingModuleBuilder): TestingModuleBuilder {
    return builder
      .overrideProvider(UNANSWERED_ORDERS_SWEEP_TICKS)
      .useValue(this.unansweredOrders)
      .overrideProvider(UNCOLLECTED_ORDERS_SWEEP_TICKS)
      .useValue(this.uncollectedOrders)
      .overrideProvider(CUSTOMER_DETAILS_SWEEP_TICKS)
      .useValue(this.customerDetails)
      .overrideProvider(SHRED_SWEEP_TICKS)
      .useValue(this.dueKeys);
  }

  expireUnansweredOrders(): void {
    this.unansweredOrders.next();
  }

  endUncollectedOrders(): void {
    this.uncollectedOrders.next();
  }

  eraseCustomerDetails(): void {
    this.customerDetails.next();
  }

  shredDueKeys(): void {
    this.dueKeys.next();
  }
}
