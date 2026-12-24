import { Instant } from '@market-miam/common';
import { CheckpointedProcessor, EventHandlers, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { PaymentCapturedByHand, PaymentId, WrongCodeAlarmTripped, marketDayFrom } from '../order';
import { OperatorEmails, PaymentCapturedByHandAlarm, WrongCodeAlarm } from '../operator-emails';

@CheckpointedProcessor('emails-operator')
export class EmailsOperator implements Processor {
  private readonly handlers = new EventHandlers<WrongCodeAlarmTripped | PaymentCapturedByHand>({
    WrongCodeAlarmTripped: (event) =>
      this.emails.wrongCodeAlarm(new WrongCodeAlarm(marketDayFrom(event.payload, vendorIdFrom(event)), new Instant(event.payload.trippedAt))),
    PaymentCapturedByHand: (event) =>
      this.emails.paymentCapturedByHand(
        new PaymentCapturedByHandAlarm(
          marketDayFrom(event.payload, vendorIdFrom(event)),
          new PaymentId(event.payload.paymentId),
          new Instant(event.payload.capturedAt),
        ),
      ),
  });

  constructor(private readonly emails: OperatorEmails) {}

  async handle(event: StoredEvent<WrongCodeAlarmTripped | PaymentCapturedByHand>): Promise<void> {
    await this.handlers.handle(event);
  }

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }
}
