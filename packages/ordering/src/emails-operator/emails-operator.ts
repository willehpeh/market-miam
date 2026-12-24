import { Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { WrongCodeAlarmTripped, marketDayFrom } from '../order';
import { OperatorEmails, WrongCodeAlarm } from '../operator-emails';

@CheckpointedProcessor('emails-operator')
export class EmailsOperator implements Processor {
  constructor(private readonly emails: OperatorEmails) {}

  async handle(event: StoredEvent<WrongCodeAlarmTripped>): Promise<void> {
    const tripped = event.payload;
    await this.emails.wrongCodeAlarm(new WrongCodeAlarm(marketDayFrom(tripped, vendorIdFrom(event)), new Instant(tripped.trippedAt)));
  }

  eventTypes(): string[] {
    return ['WrongCodeAlarmTripped'];
  }
}
