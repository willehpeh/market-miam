import { Command } from '@nestjs/cqrs';

export class RecordDisputeWon extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly disputeId: string,
    readonly wonAt: string,
  ) { super(); }
}
