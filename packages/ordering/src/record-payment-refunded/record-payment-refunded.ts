import { Command } from '@nestjs/cqrs';

export class RecordPaymentRefunded extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly refundId: string,
    readonly refundedAt: string,
  ) { super(); }
}
