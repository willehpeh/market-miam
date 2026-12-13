import { Command } from '@nestjs/cqrs';

export class RecordHoldReleased extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly releasedAt: string,
  ) { super(); }
}
