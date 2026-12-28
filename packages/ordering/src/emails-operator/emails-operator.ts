import { Command } from '@nestjs/cqrs';
import { Clock, Instant } from '@market-miam/common';
import { CheckpointedProcessor, EventHandlers, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { PaymentCapturedByHand, PaymentId, VendorMarketDay, WrongCodeAlarmTripped, marketDayFrom } from '../order';
import { OperatorEmails, PaymentCapturedByHandAlarm, WrongCodeAlarm } from '../operator-emails';

type Alarming = WrongCodeAlarmTripped | PaymentCapturedByHand;

@CheckpointedProcessor('emails-operator')
export class EmailsOperator implements Processor {
  private readonly handlers = new EventHandlers<Alarming>({
    WrongCodeAlarmTripped: (event) =>
      this.unlessOver(this.dayOf(event), (day) => this.emails.wrongCodeAlarm(new WrongCodeAlarm(day, new Instant(event.payload.trippedAt)))),
    PaymentCapturedByHand: (event) =>
      this.unlessOver(this.dayOf(event), (day) =>
        this.emails.paymentCapturedByHand(
          new PaymentCapturedByHandAlarm(day, new PaymentId(event.payload.paymentId), new Instant(event.payload.capturedAt)),
        ),
      ),
  });

  constructor(
    private readonly emails: OperatorEmails,
    private readonly clock: Clock,
  ) {}

  async process(event: StoredEvent<Alarming>): Promise<Command<unknown>[]> {
    await this.handlers.handle(event);
    return [];
  }

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  private dayOf(event: StoredEvent<Alarming>): VendorMarketDay {
    return marketDayFrom(event.payload, vendorIdFrom(event));
  }

  private async unlessOver(day: VendorMarketDay, email: (day: VendorMarketDay) => Promise<void>): Promise<void> {
    if (!day.isOverAt(this.clock.now())) {
      await email(day);
    }
  }
}
