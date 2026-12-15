import { Command } from '@nestjs/cqrs';

export class RecordRefundFailed extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly refundId: string,
    readonly failedAt: string,
  ) { super(); }
}
