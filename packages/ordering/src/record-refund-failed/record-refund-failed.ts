import { Command } from '@nestjs/cqrs';

export class RecordRefundFailed extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly refundId: string,
    readonly amount: number,
    readonly failedAt: string,
  ) { super(); }
}
