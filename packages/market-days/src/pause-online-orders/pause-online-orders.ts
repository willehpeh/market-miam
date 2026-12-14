import { Command } from '@nestjs/cqrs';

export class PauseOnlineOrders extends Command<void> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly minutes?: number,
  ) { super(); }
}
