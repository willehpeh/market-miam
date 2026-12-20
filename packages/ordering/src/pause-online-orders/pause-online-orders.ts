import { Command } from '@nestjs/cqrs';
import { PauseLength } from '../order';

export class PauseOnlineOrders extends Command<void> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly length: PauseLength,
  ) { super(); }
}
