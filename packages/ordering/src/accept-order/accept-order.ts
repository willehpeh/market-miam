import { Command } from '@nestjs/cqrs';

export class AcceptOrder extends Command<void> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly orderId: string,
  ) { super(); }
}
