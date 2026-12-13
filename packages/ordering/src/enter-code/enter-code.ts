import { Command } from '@nestjs/cqrs';
import { CodeEntry } from '../order';

export class EnterCode extends Command<CodeEntry> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly code: string,
  ) { super(); }
}
