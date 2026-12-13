import { Command } from '@nestjs/cqrs';

export class HandOverWithoutCode extends Command<void> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly orderId: string,
  ) { super(); }
}
