import { Command } from '@nestjs/cqrs';

export class RecordPaymentDisputed extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly disputeId: string,
    readonly disputedAt: string,
  ) { super(); }
}
