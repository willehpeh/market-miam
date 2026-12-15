import { Command } from '@nestjs/cqrs';

export class RecordDisputeLost extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly disputeId: string,
    readonly lostAt: string,
  ) { super(); }
}
