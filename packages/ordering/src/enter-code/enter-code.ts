import { Command } from '@nestjs/cqrs';
import { CodeEntryOutcome } from '../order';

export class EnterCode extends Command<CodeEntryOutcome> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly code: string,
  ) { super(); }
}
