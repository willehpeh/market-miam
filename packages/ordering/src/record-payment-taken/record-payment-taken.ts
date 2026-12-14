import { Command } from '@nestjs/cqrs';

export class RecordPaymentTaken extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly receivedAt: string,
  ) { super(); }
}
