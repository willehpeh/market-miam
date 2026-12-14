import { Command } from '@nestjs/cqrs';

export class RecordPaymentDisputed extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly disputeId: string,
    readonly amount: number,
    readonly disputedAt: string,
  ) { super(); }
}
