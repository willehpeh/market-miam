import { Command } from '@nestjs/cqrs';

export class RecordPaymentRefunded extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly refundId: string,
    readonly amount: number,
    readonly refundedAt: string,
  ) { super(); }
}
