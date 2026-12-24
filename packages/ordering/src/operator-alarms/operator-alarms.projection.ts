import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { PaymentCapturedByHand, WrongCodeAlarmTripped } from '../order';
import { OperatorAlarmsStore } from './operator-alarms.store';

@CheckpointedProjection('operator-alarms')
export class OperatorAlarmsProjection implements Projection {
  private readonly handlers = new EventHandlers<WrongCodeAlarmTripped | PaymentCapturedByHand>({
    WrongCodeAlarmTripped: (event) => {
      const { marketId, date, trippedAt } = event.payload;
      return this.store.add({ kind: 'wrong-codes', vendorId: vendorIdFrom(event), marketId, date, raisedAt: trippedAt });
    },
    PaymentCapturedByHand: (event) => {
      const { marketId, date, capturedAt, paymentId } = event.payload;
      return this.store.add({ kind: 'payment-captured-by-hand', vendorId: vendorIdFrom(event), marketId, date, raisedAt: capturedAt, paymentId });
    },
  });

  constructor(private readonly store: OperatorAlarmsStore) {}

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  reset(): Promise<void> {
    return this.store.clear();
  }
}
